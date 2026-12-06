import {Container, FillGradient, Graphics, Point} from "pixi.js";
import {gsap} from "gsap";
import {GRID, ROTATE_SNAP_DEG, WORLD_HEIGHT, WORLD_WIDTH} from "../constants/constants.js";
import {getPart, normalizeSpec} from "../sim/parts.js";
import {canPlace, clampInside, findOverlaps, insideWorld} from "../sim/placement.js";
import {Simulation} from "../sim/simulation.js";
import {contactMarkers, isElectric} from "../sim/circuit.js";
import {allAxles, axleAt, beltFits, beltGeometry, driveForecast, driveMarkers, gearing, gearPhases, isBelt, isDriven} from "../sim/drive.js";
import {PartView} from "../view/part-views.js";
import {Sender} from "../modules/sender/event-sender.js";
import {COLORS, THEMES} from "../ui/theme.js";
import {burst, destroyDeep, drawIcon} from "../ui/widgets.js";
import {audio} from "../audio/audio.js";

const snap = v => Math.round(v / GRID) * GRID;
const normDeg = a => ((Math.round(a) % 360) + 540) % 360 - 180;

export const itemKey = (type, params) => `${type}|${JSON.stringify(params ?? {})}`;

/** What a belt is put on, for saving (its position follows from that). */
const beltRefs = spec => {
    if (!isBelt(spec)) return {};
    const out = {from: spec.from, to: spec.to};
    if (spec.fromAxle) out.fromAxle = spec.fromAxle;
    if (spec.toAxle) out.toAxle = spec.toAxle;
    if (spec.cross) out.cross = true;
    return out;
};

/** A curved arrow around an axle showing which way it will turn (red ring: jammed). */
/** A straight arrow under a rack: the way it will slide. */
const drawSlideArrow = (g, {x, y, rack: {ux, uy}, omega, jammed}) => {
    if (jammed) {
        g.moveTo(x - 10, y - 10).lineTo(x + 10, y + 10).moveTo(x - 10, y + 10).lineTo(x + 10, y - 10)
            .stroke({width: 5, color: COLORS.red, cap: 'round'});
        return;
    }
    const s = Math.sign(omega), L = 60;
    const tip = {x: x + ux * L * s, y: y + uy * L * s};
    g.moveTo(x - ux * L * s, y - uy * L * s).lineTo(tip.x - ux * 10 * s, tip.y - uy * 10 * s)
        .stroke({width: 5, color: COLORS.orange, alpha: 0.9, cap: 'round'});
    g.poly([tip.x, tip.y, tip.x - ux * 18 * s - uy * 11, tip.y - uy * 18 * s + ux * 11, tip.x - ux * 18 * s + uy * 11, tip.y - uy * 18 * s - ux * 11])
        .fill({color: COLORS.orange, alpha: 0.95});
};

const drawTurnArrow = (g, f) => {
    const {x, y, r, omega, jammed} = f;
    if (f.rack) return drawSlideArrow(g, f);
    if (jammed) {
        g.moveTo(x + r, y).circle(x, y, r).stroke({width: 5, color: COLORS.red, alpha: 0.8});
        g.moveTo(x - 8, y - r - 8).lineTo(x + 8, y - r + 8).moveTo(x - 8, y - r + 8).lineTo(x + 8, y - r - 8)
            .stroke({width: 5, color: COLORS.red, cap: 'round'});
        return;
    }
    const a0 = -Math.PI * 0.9, a1 = a0 + Math.PI * 1.3;
    g.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r).arc(x, y, r, a0, a1).stroke({width: 5, color: COLORS.orange, alpha: 0.9, cap: 'round'});
    // Arrowhead at the end it turns towards, pointing along the turn.
    const end = omega > 0 ? a1 : a0;
    const s = Math.sign(omega);
    const tip = {x: x + Math.cos(end) * r, y: y + Math.sin(end) * r};
    const t = {x: -Math.sin(end) * s, y: Math.cos(end) * s};
    const n = {x: Math.cos(end), y: Math.sin(end)};
    g.poly([tip.x + t.x * 12, tip.y + t.y * 12, tip.x - n.x * 9, tip.y - n.y * 9, tip.x + n.x * 9, tip.y + n.y * 9])
        .fill({color: COLORS.orange, alpha: 0.95});
};

/**
 * The playing field: holds the part specs, their views, drag & drop,
 * selection/rotation, and the running simulation.
 *
 * editor = false → level parts are locked, the player places inventory parts.
 * editor = true  → every part can be moved, rotated, deleted and tuned.
 */
export class Board extends Container {
    constructor({stage, level, editor = false, isOverPanel = () => false}) {
        super();
        this.stage = stage;
        this.editor = editor;
        this.isOverPanel = isOverPanel;
        this.events = new Sender();
        this.mode = 'build';
        this.specs = [];
        this.views = new Map();
        this.inventory = [];
        this.selectedId = null;
        this.linkFrom = null;
        this.counter = 0;
        this.eventMode = 'static';

        this.bg = this.addChild(new Graphics());
        this.bg.eventMode = 'static';
        this.bg.on('pointerdown', e => {
            if (this.mode !== 'build') return;
            if (this.beltPick) this.#beltTap(this.#toWorld(e.global));
            else this.select(null);
        });
        this.linksLayer = this.addChild(new Graphics());
        this.partsLayer = this.addChild(new Container());
        const mask = this.addChild(new Graphics().roundRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 24).fill(0xffffff));
        this.partsLayer.mask = mask;
        // Contact dots of electric parts in build mode: green = touching another contact.
        this.contactsLayer = this.addChild(new Graphics());
        // Putting a belt on: glowing axles and the belt being stretched.
        this.beltLayer = this.addChild(new Graphics());
        this.beltPick = null;
        // Overlays only show things: taps go through to the parts under them.
        this.contactsLayer.eventMode = 'none';
        this.beltLayer.eventMode = 'none';
        this.fxLayer = this.addChild(new Container());
        this.selection = this.addChild(new Container());
        this.dragLayer = this.addChild(new Container());
        this.#buildSelection();

        this.onMove = e => this.#pointerMove(e);
        this.onUp = e => this.#pointerUp(e);
        stage.on('globalpointermove', this.onMove);
        stage.on('pointerup', this.onUp);
        stage.on('pointerupoutside', this.onUp);
        this.onWheel = e => this.#wheel(e);
        window.addEventListener('wheel', this.onWheel, {passive: true});

        this.load(level);
    }

    destroy(options) {
        this.stage.off('globalpointermove', this.onMove);
        this.stage.off('pointerup', this.onUp);
        this.stage.off('pointerupoutside', this.onUp);
        window.removeEventListener('wheel', this.onWheel);
        this.sim?.destroy();
        super.destroy(options);
    }

    // ---------- level data ----------

    load(level) {
        this.level = level;
        for (const view of this.views.values()) destroyDeep(view);
        this.views.clear();
        this.specs = [];
        this.drawBackground(level.theme ?? 'lab');
        for (const part of level.parts) this.#addSpec({...normalizeSpec(part), locked: !this.editor});
        this.#syncBelts();
        this.inventory = (level.inventory ?? []).map(i => ({
            key: itemKey(i.type, i.params), type: i.type, params: i.params ?? {}, count: i.count
        }));
        this.#refreshLinks();
        this.events.send('inventory', this.inventory);
    }

    /** Level parts (editor) as plain JSON. */
    partsData() {
        return this.specs.map(({locked, item, ...rest}) => {
            const def = getPart(rest.type);
            const params = {};
            for (const [k, v] of Object.entries(rest.params)) {
                if (JSON.stringify(def.defaults[k]) !== JSON.stringify(v)) params[k] = v;
            }
            const out = {id: rest.id, type: rest.type, ...beltRefs(rest)};
            if (!isBelt(rest)) Object.assign(out, {x: Math.round(rest.x), y: Math.round(rest.y)});
            if (rest.angle && !isBelt(rest)) out.angle = rest.angle;
            if (Object.keys(params).length) out.params = params;
            return out;
        });
    }

    /** Parts the player placed (for recording a solution). */
    placedData() {
        return this.specs.filter(s => s.item).map(s => {
            // Ids are kept: belts refer to the parts they are put on.
            const out = isBelt(s) ? {id: s.id, type: s.type, ...beltRefs(s)} : {id: s.id, type: s.type, x: Math.round(s.x), y: Math.round(s.y), angle: s.angle};
            const item = this.inventory.find(i => i.key === s.item);
            if (item && Object.keys(item.params).length) out.params = item.params;
            return out;
        });
    }

    totalStars() {
        return this.specs.filter(s => s.type === 'star').length;
    }

    drawBackground(themeName) {
        const theme = THEMES[themeName] ?? THEMES.lab;
        const g = this.bg.clear();
        const grad = new FillGradient({
            type: 'linear', start: {x: 0, y: 0}, end: {x: 0, y: 1},
            colorStops: [{offset: 0, color: theme.top}, {offset: 1, color: theme.bottom}]
        });
        g.roundRect(-8, -8, WORLD_WIDTH + 16, WORLD_HEIGHT + 16, 30).fill({color: 0xffffff, alpha: 0.35});
        g.roundRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 24).fill(grad);
        for (let x = 50; x < WORLD_WIDTH; x += 50) g.moveTo(x, 4).lineTo(x, WORLD_HEIGHT - 4).stroke({width: 1, color: theme.grid, alpha: 0.6});
        for (let y = 50; y < WORLD_HEIGHT; y += 50) g.moveTo(4, y).lineTo(WORLD_WIDTH - 4, y).stroke({width: 1, color: theme.grid, alpha: 0.6});
        switch (themeName) {
            case 'garden':
                g.ellipse(300, WORLD_HEIGHT + 60, 420, 160).fill({color: theme.deco, alpha: 0.5});
                g.ellipse(1200, WORLD_HEIGHT + 80, 560, 190).fill({color: theme.deco, alpha: 0.4});
                break;
            case 'sky':
                for (const [x, y, s] of [[260, 160, 1], [900, 110, 1.3], [1350, 260, 0.9], [600, 420, 0.8]]) {
                    g.ellipse(x, y, 90 * s, 34 * s).fill({color: 0xffffff, alpha: 0.7});
                    g.ellipse(x - 40 * s, y + 6 * s, 60 * s, 28 * s).fill({color: 0xffffff, alpha: 0.7});
                    g.ellipse(x + 46 * s, y + 8 * s, 56 * s, 24 * s).fill({color: 0xffffff, alpha: 0.7});
                }
                break;
            case 'workshop':
                for (let x = 25; x < WORLD_WIDTH; x += 50) for (let y = 25; y < WORLD_HEIGHT; y += 50) g.circle(x, y, 3).fill({color: theme.deco, alpha: 0.6});
                break;
            default:
                for (const [x, y, r] of [[1450, 140, 90], [1330, 230, 50], [140, 760, 70]]) {
                    g.circle(x, y, r).stroke({width: 14, color: theme.deco, alpha: 0.35});
                    g.circle(x, y, r * 0.35).fill({color: theme.deco, alpha: 0.25});
                }
        }
        g.roundRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 24).stroke({width: 4, color: 0xffffff, alpha: 0.8});
    }

    #addSpec(spec) {
        this.specs.push(spec);
        const view = new PartView(spec);
        this.views.set(spec.id, view);
        this.#putOnLayer(view);
        this.#makeInteractive(view, spec.id);
        return view;
    }

    /** Wires lie under the other parts, so they never cover what the player wants to grab. */
    #putOnLayer(view) {
        if (view.spec.type === 'wire') this.partsLayer.addChildAt(view, 0);
        else this.partsLayer.addChild(view);
    }

    #removeSpec(id) {
        this.specs = this.specs.filter(s => s.id !== id);
        const view = this.views.get(id);
        if (view) destroyDeep(view);
        this.views.delete(id);
        for (const s of this.specs) {
            if (s.params.links?.includes(id)) s.params.links = s.params.links.filter(l => l !== id);
        }
        if (this.selectedId === id) this.select(null);
        // A belt can not hang on a part that is gone.
        for (const belt of this.specs.filter(b => isBelt(b) && (b.from === id || b.to === id))) this.#returnToPanel(belt);
        this.#refreshLinks();
    }

    spec(id) {
        return this.specs.find(s => s.id === id);
    }

    #editable(spec) {
        return this.editor || !spec.locked;
    }

    #newId(type) {
        let id;
        do id = this.editor ? `${type}${++this.counter}` : `p${++this.counter}`;
        while (this.specs.some(s => s.id === id));
        return id;
    }

    // ---------- interaction ----------

    #makeInteractive(view, id) {
        view.eventMode = 'static';
        view.cursor = 'pointer';
        view.on('pointerdown', e => {
            if (this.mode !== 'build') return;
            e.stopPropagation();
            const spec = this.spec(id);
            if (this.beltPick) return this.#beltTap(this.#toWorld(e.global));
            if (this.linkFrom) return this.#tryLink(spec);
            if (!this.#editable(spec)) return;
            this.select(id);
            // A belt sits on its axles: it moves with them, not by itself.
            if (!isBelt(spec)) this.#beginDrag(spec, e.global, false);
        });
    }

    #toWorld(global) {
        return this.toLocal(global);
    }

    #beginDrag(spec, global, isNew, item) {
        const p = this.#toWorld(global);
        const view = this.views.get(spec.id);
        this.drag = {
            id: spec.id, isNew, item,
            offset: isNew ? {x: 0, y: 0} : {x: spec.x - p.x, y: spec.y - p.y},
            start: {x: spec.x, y: spec.y, angle: spec.angle},
            moved: isNew
        };
        this.dragLayer.addChild(view);
        this.selection.visible = false;
        gsap.to(view.scale, {x: 1.06, y: 1.06, duration: 0.12});
        audio.play('pick');
    }

    /** Drag a new part out of the inventory (play) or palette (editor). */
    dragNew(type, params, global, item) {
        if (this.mode !== 'build') return;
        if (getPart(type).drive?.belt) return this.#startBelt(params, item);
        const p = this.#toWorld(global);
        const spec = {...normalizeSpec({id: this.#newId(type), type, x: snap(p.x), y: snap(p.y), params}), locked: false, item: item?.key};
        this.#addSpec(spec);
        if (item) {
            item.count--;
            this.events.send('inventory', this.inventory);
        }
        this.select(spec.id);
        this.#beginDrag(spec, global, true, item);
    }

    #pointerMove(e) {
        if (this.rotating) return this.#rotateMove(e);
        if (this.beltPick) return this.#drawBeltPick(this.#toWorld(e.global));
        if (!this.drag) return;
        const spec = this.spec(this.drag.id);
        const p = this.#toWorld(e.global);
        const x = snap(p.x + this.drag.offset.x);
        const y = snap(p.y + this.drag.offset.y);
        if (x === spec.x && y === spec.y) return;
        this.drag.moved = true;
        spec.x = x;
        spec.y = y;
        const view = this.views.get(spec.id);
        view.position.set(x, y);
        view.tint = this.#valid(spec) ? 0xffffff : 0xff8080;
        if (isDriven(spec.type)) this.#syncBelts();
        if (isElectric(spec.type) || isDriven(spec.type)) this.#refreshContacts();
        if (this.isOverPanel(e.global)) view.alpha = 0.5;
        else view.alpha = 1;
    }

    #valid(spec) {
        if (this.editor) return insideWorld(spec);
        return canPlace(spec, this.specs);
    }

    #pointerUp(e) {
        if (this.rotating) return this.#rotateEnd();
        if (!this.drag) return;
        const {id, isNew, start, item, moved} = this.drag;
        this.drag = null;
        const spec = this.spec(id);
        const view = this.views.get(id);
        this.#putOnLayer(view);
        gsap.to(view.scale, {x: 1, y: 1, duration: 0.12});
        view.tint = 0xffffff;
        view.alpha = 1;

        if (this.isOverPanel(e.global)) {
            this.#returnToPanel(spec);
            return;
        }
        if (!insideWorld(spec)) {
            Object.assign(spec, clampInside(spec));
            view.applySpec(spec);
        }
        if (!this.#valid(spec)) {
            audio.play('error');
            if (isNew) {
                this.#returnToPanel(spec, item);
                return;
            }
            Object.assign(spec, start);
            view.applySpec(spec);
            this.#syncBelts();
        } else if (moved) {
            audio.play('place');
            this.events.send('changed');
        }
        this.#dropLooseBelts();
        this.#showSelection();
        this.#refreshLinks();
    }

    #returnToPanel(spec) {
        if (spec.item) {
            const inv = this.inventory.find(i => i.key === spec.item);
            if (inv) inv.count++;
            this.events.send('inventory', this.inventory);
        }
        this.#removeSpec(spec.id);
        audio.play('click');
        this.events.send('changed');
    }

    deleteSelected() {
        const spec = this.spec(this.selectedId);
        if (spec && this.#editable(spec)) this.#returnToPanel(spec);
    }

    /** Put every player part back into the inventory. */
    clearPlaced() {
        for (const spec of this.specs.filter(s => s.item)) this.#returnToPanel(spec);
    }

    select(id) {
        if (this.selectedId === id) return;
        this.selectedId = id;
        this.#showSelection();
        this.events.send('select', id ? this.spec(id) : null);
    }

    #buildSelection() {
        this.selOutline = this.selection.addChild(new Graphics());
        const handle = this.rotHandle = this.selection.addChild(new Container());
        handle.addChild(new Graphics().circle(0, 0, 30).fill(COLORS.primary).stroke({width: 4, color: 0xffffff}));
        handle.addChild(drawIcon(new Graphics(), 'rotateR', 32));
        handle.eventMode = 'static';
        handle.cursor = 'grab';
        handle.on('pointerdown', e => {
            e.stopPropagation();
            const spec = this.spec(this.selectedId);
            this.rotating = {start: spec.angle};
        });
        const del = this.delBtn = this.selection.addChild(new Container());
        del.addChild(new Graphics().circle(0, 0, 26).fill(COLORS.red).stroke({width: 4, color: 0xffffff}));
        del.addChild(drawIcon(new Graphics(), 'close', 26));
        del.eventMode = 'static';
        del.cursor = 'pointer';
        del.on('pointerdown', e => e.stopPropagation());
        del.on('pointertap', () => this.deleteSelected());
        // Belts: cross / uncross (a crossed belt turns the other way).
        const cross = this.crossBtn = this.selection.addChild(new Container());
        cross.addChild(new Graphics().circle(0, 0, 26).fill(COLORS.orange).stroke({width: 4, color: 0xffffff})
            .moveTo(-11, -9).lineTo(11, 9).moveTo(-11, 9).lineTo(11, -9).stroke({width: 5, color: 0xffffff, cap: 'round'}));
        cross.eventMode = 'static';
        cross.cursor = 'pointer';
        cross.on('pointerdown', e => e.stopPropagation());
        cross.on('pointertap', () => this.toggleCross());
        this.selection.visible = false;
    }

    #showSelection() {
        const spec = this.spec(this.selectedId);
        if (!spec || this.mode !== 'build') {
            this.selection.visible = false;
            return;
        }
        const def = getPart(spec.type);
        const {w, h} = def.size(spec.params, spec);
        const a = spec.angle * Math.PI / 180;
        const g = this.selOutline.clear();
        g.position.set(spec.x, spec.y);
        g.rotation = a;
        g.roundRect(-w / 2 - 12, -h / 2 - 12, w + 24, h + 24, 14).stroke({width: 4, color: COLORS.primary, alpha: 0.9});
        const r = h / 2 + 62;
        this.rotHandle.visible = def.rotatable;
        this.rotHandle.position.set(spec.x + Math.sin(a) * r, spec.y - Math.cos(a) * r);
        const corner = Math.max(w, h) / 2;
        this.delBtn.position.set(
            Math.min(WORLD_WIDTH - 30, spec.x + Math.min(corner, 140) + 30),
            Math.max(30, spec.y - Math.min(corner, 140) - 10));
        this.crossBtn.visible = isBelt(spec) && this.#editable(spec);
        this.crossBtn.position.set(this.delBtn.x - 64, this.delBtn.y);
        this.selection.visible = true;
    }

    #rotateMove(e) {
        const spec = this.spec(this.selectedId);
        const p = this.#toWorld(e.global);
        const deg = Math.atan2(p.y - spec.y, p.x - spec.x) * 180 / Math.PI + 90;
        const snapped = normDeg(Math.round(deg / ROTATE_SNAP_DEG) * ROTATE_SNAP_DEG);
        if (snapped === spec.angle) return;
        spec.angle = snapped;
        const view = this.views.get(spec.id);
        view.applySpec(spec);
        view.tint = this.#valid(spec) ? 0xffffff : 0xff8080;
        if (isDriven(spec.type)) this.#syncBelts();
        if (isElectric(spec.type) || isDriven(spec.type)) this.#refreshContacts();
        audio.play('rotate');
        this.#showSelection();
    }

    #rotateEnd() {
        const spec = this.spec(this.selectedId);
        const view = this.views.get(spec.id);
        if (!this.#valid(spec)) {
            audio.play('error');
            spec.angle = this.rotating.start;
            view.applySpec(spec);
        }
        view.tint = 0xffffff;
        this.rotating = null;
        this.#syncBelts();
        this.#dropLooseBelts();
        this.#refreshLinks();
        this.#showSelection();
        this.events.send('changed');
    }

    rotateSelected(delta) {
        const spec = this.spec(this.selectedId);
        if (!spec || this.mode !== 'build' || !getPart(spec.type).rotatable || !this.#editable(spec)) return;
        const prev = spec.angle;
        spec.angle = normDeg(spec.angle + delta);
        if (!this.#valid(spec)) {
            spec.angle = prev;
            audio.play('error');
            return;
        }
        this.views.get(spec.id).applySpec(spec);
        this.#syncBelts();
        this.#dropLooseBelts();
        audio.play('rotate');
        this.#showSelection();
        this.#refreshLinks();
        this.events.send('changed');
    }

    #wheel(e) {
        if (this.selectedId && !this.drag) this.rotateSelected(Math.sign(e.deltaY) * ROTATE_SNAP_DEG);
    }

    /** Editor: change params of the selected part (size, direction...). */
    updateSelectedParams(patch) {
        const spec = this.spec(this.selectedId);
        if (!spec) return;
        const before = structuredClone(spec.params);
        Object.assign(spec.params, patch);
        if (!insideWorld(spec)) {
            spec.params = before;
            audio.play('error');
            return;
        }
        this.views.get(spec.id).applySpec(spec);
        this.#showSelection();
        this.#refreshLinks();
        this.events.send('select', spec);
        this.events.send('changed');
    }

    /** Editor: next tapped powered part gets linked to this button. */
    startLink(buttonId) {
        this.linkFrom = buttonId;
    }

    #tryLink(target) {
        const button = this.spec(this.linkFrom);
        this.linkFrom = null;
        if (!button || !getPart(target.type).tags.includes('powered')) {
            audio.play('error');
            this.events.send('link', false);
            return;
        }
        const links = new Set(button.params.links ?? []);
        links.has(target.id) ? links.delete(target.id) : links.add(target.id);
        button.params.links = [...links];
        audio.play('press');
        this.#refreshLinks();
        this.events.send('link', true);
        this.events.send('changed');
    }

    #refreshContacts() {
        const g = this.contactsLayer.clear();
        for (const m of [...contactMarkers(this.specs), ...driveMarkers(this.specs)]) {
            g.circle(m.x, m.y, 9).fill({color: m.connected ? COLORS.green : 0xffffff, alpha: 0.9})
                .stroke({width: 3, color: m.connected ? COLORS.greenDark : COLORS.grey});
        }
        // Which way things will turn once started.
        for (const f of driveForecast(this.specs)) drawTurnArrow(g, f);
        // Turn meshing gears so their teeth fall into each other's gaps, as they will when running.
        for (const [id, turn] of gearPhases(gearing(this.specs))) {
            const wheel = this.views.get(id)?.parts.wheel;
            if (wheel) wheel.rotation = turn;
        }
    }

    #refreshLinks() {
        this.#refreshContacts();
        const g = this.linksLayer.clear();
        for (const s of this.specs) {
            for (const id of s.params.links ?? []) {
                const t = this.spec(id);
                if (!t) continue;
                const len = Math.hypot(t.x - s.x, t.y - s.y);
                const n = Math.floor(len / 24);
                for (let i = 0; i < n; i += 2) {
                    const a = i / n, b = Math.min(1, (i + 1) / n);
                    g.moveTo(s.x + (t.x - s.x) * a, s.y + (t.y - s.y) * a)
                        .lineTo(s.x + (t.x - s.x) * b, s.y + (t.y - s.y) * b);
                }
                g.stroke({width: 5, color: COLORS.orange, alpha: 0.75, cap: 'round'});
                g.circle(t.x, t.y, 10).fill({color: COLORS.orange, alpha: 0.8});
            }
        }
    }

    // ---------- belts ----------

    #startBelt(params, item) {
        this.select(null);
        this.beltPick = {params: params ?? {}, item, from: null};
        this.#drawBeltPick();
        audio.play('pick');
        this.events.send('belt', 'first');
    }

    cancelBelt() {
        if (!this.beltPick) return;
        this.beltPick = null;
        this.beltLayer.clear();
        this.events.send('belt', null);
    }

    /** A tap while putting a belt on: first axle, then second; a tap off any axle cancels. */
    #beltTap(p) {
        const pick = this.beltPick;
        const axle = axleAt(this.specs, p, pick.from?.id);
        if (!axle) {
            audio.play('click');
            this.cancelBelt();
            return;
        }
        if (!pick.from) {
            pick.from = axle;
            audio.play('press');
            this.#drawBeltPick(axle);
            this.events.send('belt', 'second');
            return;
        }
        const len = Math.hypot(axle.x - pick.from.x, axle.y - pick.from.y);
        if (!beltFits(len, pick.params)) {
            audio.play('error');
            this.events.send('belt', 'far');
            return;
        }
        const {item} = pick;
        const spec = {
            ...normalizeSpec({id: this.#newId('belt'), type: 'belt', params: pick.params}),
            from: pick.from.id, fromAxle: pick.from.index, to: axle.id, toAxle: axle.index, cross: false,
            locked: false, item: item?.key
        };
        Object.assign(spec, beltGeometry(spec, this.specs));
        this.#addSpec(spec);
        if (item) {
            item.count--;
            this.events.send('inventory', this.inventory);
        }
        this.cancelBelt();
        audio.play('place');
        this.select(spec.id);
        this.#refreshLinks();
        this.events.send('changed');
    }

    #drawBeltPick(pointer) {
        const g = this.beltLayer.clear();
        const pick = this.beltPick;
        if (!pick) return;
        for (const a of allAxles(this.specs)) {
            if (a.id === pick.from?.id) continue;
            g.circle(a.x, a.y, 34).fill({color: COLORS.primary, alpha: 0.18}).stroke({width: 5, color: COLORS.primary});
        }
        if (!pick.from) return;
        const {x, y} = pick.from;
        g.circle(x, y, 34).fill({color: COLORS.green, alpha: 0.3}).stroke({width: 5, color: COLORS.greenDark});
        if (pointer) {
            const target = axleAt(this.specs, pointer, pick.from.id) ?? pointer;
            const ok = beltFits(Math.hypot(target.x - x, target.y - y), pick.params);
            g.moveTo(x, y).lineTo(target.x, target.y).stroke({width: 8, color: ok ? COLORS.green : COLORS.red, alpha: 0.75, cap: 'round'});
        }
    }

    /** Lay every belt between its axles again (after a part moved or turned). */
    #syncBelts() {
        for (const belt of this.specs.filter(isBelt)) {
            const geo = beltGeometry(belt, this.specs);
            if (!geo) continue;
            Object.assign(belt, geo);
            const view = this.views.get(belt.id);
            view?.applySpec(belt);
            if (view) view.tint = beltFits(belt.len, belt.params) ? 0xffffff : 0xff8080;
        }
    }

    /** Belts stretched too far slip off (back to the inventory). */
    #dropLooseBelts() {
        for (const belt of this.specs.filter(s => isBelt(s) && !beltFits(s.len, s.params))) {
            audio.play('error');
            this.#returnToPanel(belt);
        }
    }

    /** Cross or uncross the selected belt. */
    toggleCross() {
        const spec = this.spec(this.selectedId);
        if (!spec || !isBelt(spec) || !this.#editable(spec) || this.mode !== 'build') return;
        spec.cross = !spec.cross;
        this.views.get(spec.id).applySpec(spec);
        audio.play('rotate');
        this.#refreshLinks();
        this.events.send('select', spec);
        this.events.send('changed');
    }

    overlapsOf(spec) {
        return findOverlaps(spec, this.specs);
    }

    // ---------- running ----------

    start() {
        if (this.mode === 'run') return;
        this.select(null);
        this.linkFrom = null;
        this.cancelBelt();
        this.mode = 'run';
        this.linksLayer.visible = false;
        this.contactsLayer.visible = false;
        this.sim = new Simulation(this.specs, {onEvent: (name, payload) => this.#simEvent(name, payload)});
    }

    stop() {
        if (this.mode !== 'run') return;
        this.sim.destroy();
        this.sim = null;
        this.mode = 'build';
        this.linksLayer.visible = this.editor;
        this.contactsLayer.visible = true;
        for (const [id, view] of this.views) {
            view.resetVisual();
            view.applySpec(this.spec(id));
        }
        this.#refreshContacts();
    }

    update(dt) {
        if (this.mode !== 'run' || !this.sim) return;
        this.sim.update(dt);
        for (const [id, view] of this.views) {
            const inst = this.sim?.get(id);
            if (inst) view.sync(inst, dt);
        }
    }

    #simEvent(name, p) {
        const view = p?.inst ? this.views.get(p.inst.id) : null;
        switch (name) {
            case 'impact': {
                const tags = p.inst?.def.tags ?? [];
                audio.impact(p.speed, tags.includes('domino') || tags.includes('crate') ? 'knock' : 'hit');
                break;
            }
            case 'star':
                audio.play('star');
                burst(this.fxLayer, view.x, view.y, COLORS.yellow, 14, 80);
                gsap.to(view.scale, {x: 1.8, y: 1.8, duration: 0.3});
                gsap.to(view, {alpha: 0, duration: 0.3});
                break;
            case 'pop':
                audio.play('pop');
                burst(this.fxLayer, p.inst.body.position.x, p.inst.body.position.y, 0xec4899, 16, 60);
                break;
            case 'teleport': {
                audio.play('teleport');
                const out = this.views.get(p.to.id);
                burst(this.fxLayer, view.x, view.y, 0x93c5fd, 10, 50);
                burst(this.fxLayer, out.x, out.y, 0x93c5fd, 12, 70);
                break;
            }
            case 'snip':
                audio.play('snip');
                burst(this.fxLayer, p.x, p.y, 0xc08a4a, 10, 50);
                break;
            case 'bounce':
                audio.play('bounce', 0.8);
                view?.bounce();
                break;
            case 'spring':
                audio.play('spring');
                break;
            case 'press':
                audio.play('press');
                break;
            case 'lamp':
                audio.play('lamp');
                break;
            case 'switch':
                audio.play('switch');
                break;
            case 'power':
                if (!p.on) break;
                if (p.inst.def.type === 'bulb') audio.play('lamp');
                else if (['motor', 'magnet'].includes(p.inst.def.type)) audio.play('zap');
                break;
            case 'goal':
                audio.play('goal');
                burst(this.fxLayer, view.x, view.y - 40, COLORS.green, 16, 90);
                break;
            case 'win': {
                const total = this.totalStars();
                const rating = Math.max(1, 3 - (total - p.stars));
                this.events.send('win', {rating, stars: p.stars, total});
                break;
            }
        }
    }

    worldPoint(global) {
        return this.#toWorld(global ?? new Point());
    }
}

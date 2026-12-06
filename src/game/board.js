import {Circle, Container, FillGradient, Graphics, Point} from "pixi.js";
import {gsap} from "gsap";
import {GRID, ROTATE_SNAP_DEG, WORLD_HEIGHT, WORLD_WIDTH} from "../constants/constants.js";
import {getPart, normalizeSpec} from "../sim/parts.js";
import {canPlace, clampInside, findOverlaps, insideWorld} from "../sim/placement.js";
import {Simulation} from "../sim/simulation.js";
import {isElectric} from "../sim/circuit.js";
import {gearing, gearPhases, isBelt, isDriven} from "../sim/drive.js";
import {isLinked, linkFits, linkGeometry, linkRefs} from "../sim/links.js";
import {PartView} from "../view/part-views.js";
import {Sender} from "../modules/sender/event-sender.js";
import {COLORS, THEMES} from "../ui/theme.js";
import {destroyDeep, drawIcon} from "../ui/widgets.js";
import {audio} from "../audio/audio.js";
import {LinkTool} from "./link-tool.js";
import {drawContacts, drawLinks} from "./board-overlays.js";
import {playSimEvent} from "./board-fx.js";

const snap = v => Math.round(v / GRID) * GRID;
const normDeg = a => ((Math.round(a) % 360) + 540) % 360 - 180;

export const itemKey = (type, params) => `${type}|${JSON.stringify(params ?? {})}`;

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
            if (this.linker.active) this.linker.tap(this.#toWorld(e.global));
            else this.select(null);
        });
        this.linksLayer = this.addChild(new Graphics());
        this.partsLayer = this.addChild(new Container());
        const mask = this.addChild(new Graphics().roundRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 24).fill(0xffffff));
        this.partsLayer.mask = mask;
        // Contact dots of electric parts in build mode: green = touching another contact.
        this.contactsLayer = this.addChild(new Graphics());
        // Putting a belt or a wire on: glowing points and the part being stretched.
        this.linkerLayer = this.addChild(new Graphics());
        this.linker = new LinkTool({board: this, layer: this.linkerLayer, onPlace: b => this.#placeLinked(b)});
        // Overlays only show things: taps go through to the parts under them.
        this.contactsLayer.eventMode = 'none';
        this.linkerLayer.eventMode = 'none';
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
        this.#rotRepeatStop();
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
        this.#syncLinked();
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
            const out = {id: rest.id, type: rest.type, ...linkRefs(rest)};
            if (!isLinked(rest)) Object.assign(out, {x: Math.round(rest.x), y: Math.round(rest.y)});
            if (rest.angle && !isLinked(rest)) out.angle = rest.angle;
            if (Object.keys(params).length) out.params = params;
            return out;
        });
    }

    /** Parts the player placed (for recording a solution). */
    placedData() {
        return this.specs.filter(s => s.item).map(s => {
            // Ids are kept: belts and wires refer to the parts they are put on.
            const out = isLinked(s) ? {id: s.id, type: s.type, ...linkRefs(s)} : {id: s.id, type: s.type, x: Math.round(s.x), y: Math.round(s.y), angle: s.angle};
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
        // A belt or a wire can not hang on a part that is gone.
        for (const linked of this.specs.filter(b => isLinked(b) && (b.from === id || b.to === id))) this.#returnToPanel(linked);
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
            if (this.linker.active) return this.linker.tap(this.#toWorld(e.global));
            if (this.linkFrom) return this.#tryLink(spec);
            if (!this.#editable(spec)) return;
            this.select(id);
            // A belt or a wire hangs on its points: it moves with them, not by itself.
            if (!isLinked(spec)) this.#beginDrag(spec, e.global, false);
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
        if (isLinked({type, params})) {
            this.select(null);
            return this.linker.start(type, params, item);
        }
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
        if (this.linker.active) return this.linker.draw(this.#toWorld(e.global));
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
        if (spec.type === 'fuse') view.applySpec(spec);
        else view.position.set(x, y);
        this.#previewMove(spec);
        view.alpha = this.isOverPanel(e.global) ? 0.5 : 1;
    }

    /** While a part is dragged or turned: red when it can not stay there, belts, wires and contacts follow. */
    #previewMove(spec) {
        this.views.get(spec.id).tint = this.#valid(spec) ? 0xffffff : 0xff8080;
        if (isDriven(spec.type) || isElectric(spec.type) || getPart(spec.type).firePoints) this.#syncLinked();
        if (isElectric(spec.type) || isDriven(spec.type)) this.#refreshContacts();
    }

    /**
     * After any change to the parts in build mode: lay belts and wires again (stretched ones
     * come off), redraw contacts and links, move the selection frame, tell listeners.
     */
    #afterEdit({changed = true} = {}) {
        this.#syncLinked();
        this.#dropLooseLinked();
        this.#refreshLinks();
        this.#showSelection();
        if (changed) this.events.send('changed');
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
        const valid = this.#valid(spec);
        if (!valid) {
            audio.play('error');
            if (isNew) {
                this.#returnToPanel(spec, item);
                return;
            }
            Object.assign(spec, start);
            view.applySpec(spec);
        } else if (moved) {
            audio.play('place');
        }
        this.#afterEdit({changed: valid && moved});
    }

    #returnToPanel(spec) {
        if (!this.spec(spec.id)) return;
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
        this.rotGuide = this.selection.addChild(new Graphics());
        const handle = this.rotHandle = this.selection.addChild(new Container());
        handle.addChild(new Graphics().circle(0, 0, 30).fill(COLORS.primary).stroke({width: 4, color: 0xffffff}));
        handle.addChild(drawIcon(new Graphics(), 'rotateR', 32));
        handle.eventMode = 'static';
        handle.cursor = 'grab';
        // A finger needs a far bigger target than the drawn circle.
        handle.hitArea = new Circle(0, 0, 60);
        handle.on('pointerdown', e => {
            e.stopPropagation();
            const spec = this.spec(this.selectedId);
            this.rotating = {start: spec.angle};
        });
        // Tap buttons: one snap step per tap, hold to keep turning.
        this.rotBtns = [-1, 1].map(sgn => {
            const btn = this.selection.addChild(new Container());
            btn.addChild(new Graphics().circle(0, 0, 26).fill(COLORS.primary).stroke({width: 4, color: 0xffffff}));
            btn.addChild(drawIcon(new Graphics(), sgn > 0 ? 'rotateR' : 'rotateL', 28));
            btn.eventMode = 'static';
            btn.cursor = 'pointer';
            btn.hitArea = new Circle(0, 0, 42);
            btn.on('pointerdown', e => {
                e.stopPropagation();
                this.#rotRepeatStart(sgn * ROTATE_SNAP_DEG);
            });
            btn.on('pointerup', () => this.#rotRepeatStop());
            btn.on('pointerupoutside', () => this.#rotRepeatStop());
            return btn;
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
        const rope = isLinked(spec) && this.views.get(spec.id)?.rope;
        if (rope) {
            // A wire or a fuse cord is outlined along its curve.
            g.position.set(0, 0);
            g.rotation = 0;
            g.moveTo(rope.pts[0].x, rope.pts[0].y);
            for (const p of rope.pts) g.lineTo(p.x, p.y);
            g.stroke({width: 26, color: COLORS.primary, alpha: 0.3, cap: 'round', join: 'round'});
        } else {
            g.roundRect(-w / 2 - 12, -h / 2 - 12, w + 24, h + 24, 14).stroke({width: 4, color: COLORS.primary, alpha: 0.9});
        }
        const r = h / 2 + 62;
        this.rotHandle.visible = def.rotatable && !isLinked(spec);
        this.rotHandle.position.set(spec.x + Math.sin(a) * r, spec.y - Math.cos(a) * r);
        const by = Math.min(WORLD_HEIGHT - 32, spec.y + Math.min(Math.max(w, h) / 2, 140) + 56);
        for (const [i, btn] of this.rotBtns.entries()) {
            btn.visible = this.rotHandle.visible;
            btn.position.set(Math.max(32, Math.min(WORLD_WIDTH - 32, spec.x + (i === 0 ? -46 : 46))), by);
        }
        const corner = Math.max(w, h) / 2;
        this.delBtn.position.set(
            Math.min(WORLD_WIDTH - 30, spec.x + Math.min(corner, 140) + 30),
            Math.max(30, spec.y - Math.min(corner, 140) - 10));
        if (rope) {
            // Above the middle of the wire, where it is easy to find.
            const mid = rope.pts[rope.pts.length >> 1];
            this.delBtn.position.set(mid.x, Math.max(30, Math.min(...rope.pts.map(p => p.y)) - 50));
        }
        this.crossBtn.visible = isBelt(spec) && this.#editable(spec);
        this.crossBtn.position.set(this.delBtn.x - 64, this.delBtn.y);
        this.selection.visible = true;
    }

    #rotateMove(e) {
        const spec = this.spec(this.selectedId);
        const p = this.#toWorld(e.global);
        // The lever from the part to the finger: the further away, the finer the control.
        this.rotGuide.clear().moveTo(spec.x, spec.y).lineTo(p.x, p.y)
            .stroke({width: 4, color: COLORS.primary, alpha: 0.5, cap: 'round'});
        const deg = Math.atan2(p.y - spec.y, p.x - spec.x) * 180 / Math.PI + 90;
        const snapped = normDeg(Math.round(deg / ROTATE_SNAP_DEG) * ROTATE_SNAP_DEG);
        if (snapped === spec.angle) return;
        spec.angle = snapped;
        this.views.get(spec.id).applySpec(spec);
        this.#previewMove(spec);
        audio.play('rotate');
        this.#showSelection();
    }

    #rotateEnd() {
        this.rotGuide.clear();
        const spec = this.spec(this.selectedId);
        const view = this.views.get(spec.id);
        if (!this.#valid(spec)) {
            audio.play('error');
            spec.angle = this.rotating.start;
            view.applySpec(spec);
        }
        view.tint = 0xffffff;
        this.rotating = null;
        this.#afterEdit();
    }

    #rotRepeatStart(delta) {
        this.#rotRepeatStop();
        this.rotateSelected(delta);
        this.rotRepeat = setTimeout(() => {
            this.rotRepeat = setInterval(() => this.rotateSelected(delta), 150);
        }, 400);
    }

    #rotRepeatStop() {
        clearTimeout(this.rotRepeat);
        clearInterval(this.rotRepeat);
        this.rotRepeat = null;
    }

    rotateSelected(delta) {
        const spec = this.spec(this.selectedId);
        if (!spec || this.mode !== 'build' || !getPart(spec.type).rotatable || isLinked(spec) || !this.#editable(spec)) return;
        const prev = spec.angle;
        spec.angle = normDeg(spec.angle + delta);
        if (!this.#valid(spec)) {
            spec.angle = prev;
            audio.play('error');
            return;
        }
        this.views.get(spec.id).applySpec(spec);
        audio.play('rotate');
        this.#afterEdit();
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
        this.#afterEdit();
        this.events.send('select', spec);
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
        this.#afterEdit();
        this.events.send('link', true);
    }

    #refreshContacts() {
        drawContacts(this.contactsLayer, this.specs);
        // Turn meshing gears so their teeth fall into each other's gaps, as they will when running.
        for (const [id, turn] of gearPhases(gearing(this.specs))) {
            const wheel = this.views.get(id)?.parts.wheel;
            if (wheel) wheel.rotation = turn;
        }
    }

    #refreshLinks() {
        this.#refreshContacts();
        drawLinks(this.linksLayer, this.specs);
    }

    // ---------- belts and wires ----------

    cancelLinker() {
        this.linker.cancel();
    }

    /** The link tool picked two points: put the belt (wire) on them. */
    #placeLinked({type, params, item, from, to}) {
        const [fromKey, toKey] = getPart(type).link.keys;
        const spec = {
            ...normalizeSpec({id: this.#newId(type), type, params}),
            from: from.id, [fromKey]: from.index, to: to.id, [toKey]: to.index,
            locked: false, item: item?.key
        };
        if (type === 'belt') spec.cross = false;
        Object.assign(spec, linkGeometry(spec, this.specs));
        this.#addSpec(spec);
        if (item) {
            item.count--;
            this.events.send('inventory', this.inventory);
        }
        this.select(spec.id);
        this.#afterEdit();
    }

    /** Lay every belt and wire between its points again (after a part moved or turned). */
    #syncLinked() {
        for (const linked of this.specs.filter(isLinked)) {
            const geo = linkGeometry(linked, this.specs);
            if (!geo) continue;
            Object.assign(linked, geo);
            const view = this.views.get(linked.id);
            view?.applySpec(linked);
            if (view) view.tint = linkFits(linked) ? 0xffffff : 0xff8080;
        }
    }

    /** Belts and wires stretched too far come off (back to the inventory). */
    #dropLooseLinked() {
        for (const linked of this.specs.filter(s => isLinked(s) && !linkFits(s))) {
            audio.play('error');
            this.#returnToPanel(linked);
        }
    }

    /** Cross or uncross the selected belt. */
    toggleCross() {
        const spec = this.spec(this.selectedId);
        if (!spec || !isBelt(spec) || !this.#editable(spec) || this.mode !== 'build') return;
        spec.cross = !spec.cross;
        this.views.get(spec.id).applySpec(spec);
        audio.play('rotate');
        this.#afterEdit();
        this.events.send('select', spec);
    }

    overlapsOf(spec) {
        return findOverlaps(spec, this.specs);
    }

    // ---------- running ----------

    start() {
        if (this.mode === 'run') return;
        this.select(null);
        this.linkFrom = null;
        this.cancelLinker();
        this.mode = 'run';
        this.linksLayer.visible = false;
        this.contactsLayer.visible = false;
        this.sim = new Simulation(this.specs, {onEvent: (name, payload) => playSimEvent(this, name, payload)});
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
        if (this.mode !== 'run' || !this.sim) {
            for (const view of this.views.values()) view.idle(dt);
            // The frame around a selected wire follows its swing.
            if (this.spec(this.selectedId)?.type === 'wire' && !this.drag) this.#showSelection();
            return;
        }
        this.sim.update(dt);
        for (const [id, view] of this.views) {
            const inst = this.sim?.get(id);
            if (inst) view.sync(inst, dt);
        }
    }

    worldPoint(global) {
        return this.#toWorld(global ?? new Point());
    }
}

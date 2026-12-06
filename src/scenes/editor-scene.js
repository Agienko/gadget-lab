import {Container, Graphics} from "pixi.js";
import {BOARD_SCALE, BOARD_X, BOARD_Y, DESIGN_WIDTH, PANEL_HEIGHT, PANEL_WIDTH, PANEL_X, PANEL_Y} from "../constants/constants.js";
import {Board, itemKey} from "../game/board.js";
import {progress} from "../game/progress.js";
import {validateLevel} from "../levels/validate.js";
import {getPart, PARTS} from "../sim/parts.js";
import {isLinked} from "../sim/links.js";
import {ATTACH_HINTS, CATEGORY_NAMES, EDITOR, optionLabel, paletteLabel, PART_NAMES, SIZE_LABELS} from "../i18n/index.js";
import {PART_VIEWS} from "../parts/views.js";
import {partIcon} from "../view/part-views.js";
import {COLORS, THEMES, text} from "../ui/theme.js";
import {Dialog, panel, stepToast, toast, UIButton, destroyDeep} from "../ui/widgets.js";
import {audio} from "../audio/audio.js";
import {LevelSelectScene} from "./level-select-scene.js";
import {PlayScene} from "./play-scene.js";

// Every part with its variants, in registry order (src/parts/index.js); each part says how in its editor field.
const PALETTE = Object.values(PARTS).flatMap(def => (def.editor?.palette ?? [{}]).map(v => ({type: def.type, ...v})));
// Parts that make sense in the player's inventory.
const INVENTORY_TYPES = PALETTE.filter(p => PARTS[p.type].editor?.inventory !== false);

// Where the part grid and the properties of the selected part start in the panel.
const GRID_Y = 130, PROPS_Y = 620;

// Palette categories (uk.js: CATEGORY_NAMES), in order; a type missing here lands in 'basics'.
const CATEGORIES = {
    basics: ['ball', 'heavyBall', 'bouncyBall', 'crate', 'domino', 'balloon', 'plank', 'wall', 'pipe', 'bucket', 'ramp', 'trampoline'],
    mech: ['seesaw', 'spring', 'gear', 'rack', 'belt', 'paddleWheel', 'conveyor', 'fan', 'winch', 'pulley', 'hoist', 'rope', 'hook', 'scissors'],
    electric: ['battery', 'wire', 'switch', 'pushButton', 'bulb', 'lamp', 'motor', 'generator', 'solarPanel', 'magnet', 'magnetBall', 'barMagnet'],
    fire: ['candle', 'fuse', 'piezo', 'rocket', 'steamEngine'],
    goals: ['basket', 'star', 'spikes', 'button', 'gate', 'drawbridge']
};
const categoryOf = type => Object.keys(CATEGORIES).find(c => CATEGORIES[c].includes(type)) ?? 'basics';
const categoryItems = (items, cat) => items
    .filter(p => categoryOf(p.type) === cat)
    .sort((a, b) => CATEGORIES[cat].indexOf(a.type) - CATEGORIES[cat].indexOf(b.type));

/** Shorter stand-ins for long thin parts, so their palette icons are not slivers. */
const iconParams = ({type, params}) => {
    if (type === 'plank') return {...params, len: (params?.len ?? 260) > 300 ? 190 : 120};
    if (type === 'rack') return {...params, len: 150};
    if (type === 'wall') return {...params, w: 130};
    if (type === 'rope') return {...params, len: 110};
    if (type === 'fuse') return {...params, len: 130};
    if (type === 'drawbridge') return {...params, len: 160};
    return params;
};

const THEME_NAMES = Object.keys(THEMES);

export const newLevel = () => ({
    id: `my-${Date.now().toString(36)}`,
    name: EDITOR.newName,
    goal: EDITOR.newGoal,
    intro: '',
    hint: '',
    theme: 'lab',
    parts: [
        {id: 'ball1', type: 'ball', x: 200, y: 200},
        {id: 'plank1', type: 'plank', x: 300, y: 300, angle: 20, params: {len: 300}},
        {id: 'basket1', type: 'basket', x: 1300, y: 840}
    ],
    inventory: [{type: 'plank', params: {len: 260}, count: 2}]
});

/** Level editor: place fixed parts, set the player's inventory, test, save, export/import. */
export class EditorScene extends Container {
    constructor(manager, {level}) {
        super();
        this.manager = manager;
        this.level = level;
        this.tab = 'parts';
        this.category = 'basics';

        this.board = new Board({
            stage: manager.app.stage, level, editor: true,
            isOverPanel: g => this.toLocal(g).x > PANEL_X - 10
        });
        this.board.position.set(BOARD_X, BOARD_Y);
        this.board.scale.set(BOARD_SCALE);
        this.board.linksLayer.visible = true;
        this.addChild(this.board);
        this.board.events.on('select', spec => {
            // Tapping a part on the board brings its properties up, whatever tab is open.
            if (spec && this.tab === 'inventory') {
                this.tab = 'parts';
                this.#renderTabs();
                this.#renderGrid();
            }
            this.#renderProps();
        });
        this.attachHint = {};
        this.board.events.on('attach', ({type, step}) =>
            stepToast(this, this.attachHint, ATTACH_HINTS[type]?.[step], step === 'far' || step === 'busy' ? COLORS.red : COLORS.orange));
        this.board.events.on('changed', () => { delete this.level.solution; this.#sync(); });
        this.board.events.on('link', ok => toast(this, ok ? EDITOR.linkChanged : EDITOR.linkWrong, ok ? COLORS.green : COLORS.red));

        this.#topBar();
        this.#panel();

        this.onKey = e => {
            if (this.children.some(c => c instanceof Dialog)) return;
            if (e.code === 'Delete' || e.code === 'Backspace') this.board.deleteSelected();
            else if (e.code === 'KeyR') this.board.rotateSelected(e.shiftKey ? -15 : 15);
        };
        window.addEventListener('keydown', this.onKey);
    }

    destroy(options) {
        window.removeEventListener('keydown', this.onKey);
        super.destroy(options);
    }

    /** Pull the board state into this.level. */
    #sync() {
        this.level.parts = this.board.partsData();
        return this.level;
    }

    #topBar() {
        const back = new UIButton({icon: 'back', width: 100, height: 96, onTap: () => this.#exit()});
        back.position.set(80, 72);
        this.addChild(back);

        this.title = text('', {size: 42, color: COLORS.white, align: 'left'});
        this.title.position.set(160, 50);
        this.title.eventMode = 'static';
        this.title.cursor = 'text';
        this.title.on('pointertap', () => this.#rename());
        this.addChild(this.title);
        this.subtitle = text(EDITOR.subtitle, {size: 24, color: 0xc7d2fe, weight: '700', align: 'left'});
        this.subtitle.position.set(162, 104);
        this.addChild(this.subtitle);
        this.#updateTitle();

        const buttons = [
            {icon: 'text', label: EDITOR.text, onTap: () => this.#editTexts()},
            {icon: 'palette', label: EDITOR.theme, onTap: () => this.#cycleTheme()},
            {icon: 'flask', label: EDITOR.test, color: COLORS.green, dark: COLORS.greenDark, onTap: () => this.#test()},
            {icon: 'save', label: EDITOR.save, color: COLORS.blue, dark: COLORS.blueDark, onTap: () => this.#save()},
            {icon: 'export', label: EDITOR.export, color: COLORS.orange, dark: COLORS.orangeDark, onTap: () => this.#export()},
            {icon: 'import', label: EDITOR.import, color: COLORS.orange, dark: COLORS.orangeDark, onTap: () => this.#import()}
        ];
        buttons.forEach((b, i) => {
            const btn = new UIButton({width: 150, height: 96, size: 22, iconSize: 34, ...b, label: ''});
            btn.position.set(DESIGN_WIDTH - 90 - (buttons.length - 1 - i) * 162, 66);
            const label = text(b.label, {size: 20, color: COLORS.white, weight: '700'});
            label.y = 22;
            btn.face.children[1].y = -10;
            btn.face.addChild(label);
            this.addChild(btn);
        });
    }

    #updateTitle() {
        this.title.text = `✎ ${this.level.name}`;
    }

    #panel() {
        const p = new Container();
        p.position.set(PANEL_X, PANEL_Y);
        p.addChild(panel(PANEL_WIDTH, PANEL_HEIGHT, {alpha: 0.96}));
        this.addChild(p);
        this.panelBox = p;
        this.tabsBox = p.addChild(new Container());
        this.gridBox = p.addChild(new Container());
        this.gridBox.position.set(8, GRID_Y);
        this.propsBox = p.addChild(new Container());
        this.propsBox.position.set(0, PROPS_Y);
        this.#renderTabs();
        this.#renderGrid();
        this.#renderProps();
    }

    #renderTabs() {
        this.tabsBox.removeChildren().forEach(destroyDeep);
        [['parts', EDITOR.tabParts], ['inventory', EDITOR.tabInventory]].forEach(([key, label], i) => {
            const active = this.tab === key;
            const b = new UIButton({
                label, width: 152, height: 54, size: 24,
                color: active ? COLORS.primary : 0xe0e7ff, dark: active ? COLORS.primaryDark : 0xc7d2fe,
                textColor: active ? COLORS.white : COLORS.primaryDark,
                onTap: () => { this.tab = key; this.#renderTabs(); this.#renderGrid(); this.#renderProps(); }
            });
            b.position.set(PANEL_WIDTH / 2 + (i - 0.5) * 162, 36);
            this.tabsBox.addChild(b);
        });
        const cats = Object.keys(CATEGORIES);
        const w = (PANEL_WIDTH - 20 - (cats.length - 1) * 6) / cats.length;
        cats.forEach((cat, i) => {
            const active = this.category === cat;
            const b = new UIButton({
                label: CATEGORY_NAMES[cat], width: w, height: 42, size: 15,
                color: active ? COLORS.orange : 0xf1f5f9, dark: active ? COLORS.orangeDark : 0xdbe3f0,
                textColor: active ? COLORS.white : COLORS.inkSoft,
                onTap: () => { this.category = cat; this.#renderTabs(); this.#renderGrid(); }
            });
            b.position.set(10 + w / 2 + i * (w + 6), 94);
            this.tabsBox.addChild(b);
        });
    }

    #renderGrid() {
        this.gridBox.removeChildren().forEach(destroyDeep);
        if (this.tab === 'parts') {
            const CELL = 92, GAP = 8, COLS = 4;
            const items = categoryItems(PALETTE, this.category);
            const left = (PANEL_WIDTH - 16 - COLS * CELL - (COLS - 1) * GAP) / 2;
            items.forEach((item, i) => {
                const c = this.#cell(item, CELL);
                c.position.set(left + (i % COLS) * (CELL + GAP), Math.floor(i / COLS) * (CELL + GAP));
                c.eventMode = 'static';
                c.cursor = 'grab';
                c.on('pointerdown', e => this.board.dragNew(item.type, item.params, e.global));
                this.gridBox.addChild(c);
            });
            const helpY = Math.ceil(items.length / COLS) * (CELL + GAP) + 12;
            if (helpY < PROPS_Y - GRID_Y - 24) {
                const help = text(EDITOR.dragHelp, {size: 20, color: COLORS.inkSoft, weight: '700'});
                help.position.set(PANEL_WIDTH / 2 - 8, helpY);
                this.gridBox.addChild(help);
            }
        } else {
            const inv = this.level.inventory ?? (this.level.inventory = []);
            const items = categoryItems(INVENTORY_TYPES, this.category);
            const W = PANEL_WIDTH - 24, ROW = 48;
            if (!items.length) {
                const t = text(EDITOR.inventoryNone, {size: 22, color: COLORS.inkSoft, weight: '700', wrap: PANEL_WIDTH - 60});
                t.position.set(PANEL_WIDTH / 2 - 8, 60);
                this.gridBox.addChild(t);
                return;
            }
            items.forEach((item, i) => {
                const key = itemKey(item.type, item.params);
                const entry = inv.find(e => itemKey(e.type, e.params) === key);
                const count = entry?.count ?? 0;
                const row = new Container();
                row.position.set(4, i * ROW);
                const mid = (ROW - 6) / 2;
                row.addChild(new Graphics().roundRect(0, 0, W, ROW - 6, 12)
                    .fill(count ? 0xeef2ff : 0xf8fafc).stroke({width: 2, color: count ? 0xc7d2fe : 0xe2e8f0}));
                const icon = partIcon(item.type, iconParams(item), 34);
                icon.position.set(28, mid);
                icon.alpha = count ? 1 : 0.5;
                row.addChild(icon);
                const name = text(paletteLabel(item.type, item.params), {size: 16, color: count ? COLORS.ink : COLORS.inkSoft, weight: '700', align: 'left'});
                const nameW = W - 56 - 120;
                if (name.width > nameW) name.scale.set(nameW / name.width);
                name.position.set(52, mid);
                row.addChild(name);
                const minus = new UIButton({icon: 'minus', width: 34, height: 34, iconSize: 16, color: COLORS.red, dark: COLORS.redDark, onTap: () => this.#changeInventory(item, -1)});
                minus.position.set(W - 102, mid);
                const cnt = text(String(count), {size: 20, color: count ? COLORS.primaryDark : COLORS.grey});
                cnt.position.set(W - 63, mid);
                const plus = new UIButton({icon: 'plus', width: 34, height: 34, iconSize: 16, color: COLORS.green, dark: COLORS.greenDark, onTap: () => this.#changeInventory(item, 1)});
                plus.position.set(W - 24, mid);
                row.addChild(minus, cnt, plus);
                this.gridBox.addChild(row);
            });
            const helpY = items.length * ROW + 14;
            if (helpY < PANEL_HEIGHT - GRID_Y - 40) {
                const help = text(EDITOR.inventoryHelp, {size: 20, color: COLORS.inkSoft, weight: '700', wrap: PANEL_WIDTH - 20});
                help.position.set(PANEL_WIDTH / 2 - 8, helpY);
                this.gridBox.addChild(help);
            }
        }
    }

    /** A palette cell: the part's picture with its name underneath. */
    #cell(item, size) {
        const c = new Container();
        c.addChild(new Graphics().roundRect(0, 0, size, size, 14).fill(0xeef2ff).stroke({width: 2, color: 0xc7d2fe}));
        const icon = partIcon(item.type, iconParams(item), size - 34);
        icon.position.set(size / 2, (size - 24) / 2);
        c.addChild(icon);
        const label = text(paletteLabel(item.type, item.params), {size: 14, color: COLORS.primaryDark, weight: '700'});
        if (label.width > size - 8) label.scale.set((size - 8) / label.width);
        label.position.set(size / 2, size - 15);
        c.addChild(label);
        return c;
    }

    #changeInventory(item, delta) {
        const inv = this.level.inventory;
        const key = itemKey(item.type, item.params);
        let entry = inv.find(e => itemKey(e.type, e.params) === key);
        if (!entry) {
            if (delta < 0) return;
            entry = {type: item.type, ...(item.params ? {params: item.params} : {}), count: 0};
            inv.push(entry);
        }
        entry.count = Math.max(0, Math.min(9, entry.count + delta));
        if (!entry.count) inv.splice(inv.indexOf(entry), 1);
        delete this.level.solution;
        this.#renderGrid();
    }

    #renderProps() {
        const box = this.propsBox;
        box.removeChildren().forEach(destroyDeep);
        // The inventory tab uses the full panel height; properties show on the parts tab.
        if (this.tab === 'inventory') return;
        box.addChild(new Graphics().moveTo(20, 0).lineTo(PANEL_WIDTH - 20, 0).stroke({width: 2, color: 0xe2e8f0}));
        const spec = this.board.spec(this.board.selectedId);
        if (!spec) {
            const t = text(EDITOR.selectHelp, {size: 22, color: COLORS.inkSoft, weight: '700', wrap: PANEL_WIDTH - 40});
            t.position.set(PANEL_WIDTH / 2, 70);
            box.addChild(t);
            return;
        }
        const def = getPart(spec.type);
        const name = text(PART_NAMES[spec.type], {size: 26, color: COLORS.primaryDark});
        name.position.set(PANEL_WIDTH / 2, 26);
        box.addChild(name);

        const actions = [];
        const set = patch => this.board.updateSelectedParams(patch);
        const linked = isLinked(spec);
        if (def.rotatable && !linked) {
            actions.push({icon: 'rotateL', onTap: () => this.board.rotateSelected(-15)});
            actions.push({icon: 'rotateR', onTap: () => this.board.rotateSelected(15)});
        }
        for (const key of linked ? [] : def.resizable ?? []) {
            const v = spec.params[key] ?? def.size(spec.params, spec).w;
            actions.push({icon: 'minus', label: SIZE_LABELS[key], onTap: () => set({[key]: Math.max(20, v - 20)})});
            actions.push({icon: 'plus', label: `${v}`, onTap: () => set({[key]: Math.min(1600, v + 20)})});
        }
        for (const option of def.editor?.options ?? []) {
            const action = this.#optionAction(spec, option);
            if (action) actions.push(action);
        }
        actions.push({icon: 'trash', label: EDITOR.delete, color: COLORS.red, wide: true, onTap: () => this.board.deleteSelected()});

        let col = 0, row = 0;
        for (const a of actions) {
            const w = a.wide ? PANEL_WIDTH - 30 : (PANEL_WIDTH - 40) / 2;
            if (a.wide && col) { col = 0; row++; }
            const dark = a.dark ?? {[COLORS.green]: COLORS.greenDark, [COLORS.grey]: COLORS.greyDark, [COLORS.red]: COLORS.redDark, [COLORS.orange]: COLORS.orangeDark}[a.color] ?? COLORS.primaryDark;
            const b = new UIButton({width: w, height: 50, size: 20, iconSize: 22, color: a.color ?? COLORS.primary, dark, label: a.label ?? '', icon: a.icon, onTap: a.onTap});
            b.position.set(15 + w / 2 + col * (w + 10), 78 + row * 60);
            box.addChild(b);
            if (a.wide) row++;
            else if (++col === 2) { col = 0; row++; }
        }
    }

    /** A button for one editor option of the selected part (src/sim/parts.js: editor.options). */
    #optionAction(spec, option) {
        const {key, action} = option;
        if (option.when && !option.when(spec.params)) return null;
        const value = action === 'cross' ? !!spec.cross : spec.params[key];
        const color = COLORS[option.colors?.[String(value)] ?? option.color];
        const look = PART_VIEWS[spec.type].optionLook?.(key, value);
        const button = {
            icon: option.icon, wide: option.wide,
            label: optionLabel(spec.type, key ?? action, value),
            color: look?.fill ?? color, dark: look?.dark
        };
        if (action === 'cross') return {...button, onTap: () => this.board.toggleCross()};
        if (action === 'link') {
            return {...button, onTap: () => {
                this.board.startLink(spec.id);
                toast(this, EDITOR.linkStart, COLORS.orange);
            }};
        }
        const next = option.values[(option.values.indexOf(value) + 1) % option.values.length];
        return {...button, onTap: () => this.board.updateSelectedParams({[key]: next})};
    }

    #rename() {
        const name = prompt(EDITOR.promptName, this.level.name);
        if (name?.trim()) {
            this.level.name = name.trim().slice(0, 40);
            this.#updateTitle();
        }
    }

    #editTexts() {
        const goal = prompt(EDITOR.promptGoal, this.level.goal ?? '');
        if (goal !== null) this.level.goal = goal.trim();
        const intro = prompt(EDITOR.promptIntro, this.level.intro ?? '');
        if (intro !== null) this.level.intro = intro.trim();
        const hint = prompt(EDITOR.promptHint, this.level.hint ?? '');
        if (hint !== null) this.level.hint = hint.trim();
    }

    #cycleTheme() {
        const i = THEME_NAMES.indexOf(this.level.theme ?? 'lab');
        this.level.theme = THEME_NAMES[(i + 1) % THEME_NAMES.length];
        this.board.drawBackground(this.level.theme);
    }

    #check() {
        const errors = validateLevel(this.#sync());
        if (errors.length) {
            audio.play('error');
            this.addChild(new Dialog({title: EDITOR.problems, message: errors.slice(0, 4).join('\n'), buttons: [{label: EDITOR.ok}]}));
            return false;
        }
        return true;
    }

    #test() {
        if (!this.#check()) return;
        this.manager.go(PlayScene, {level: this.level, test: true});
    }

    #save() {
        if (!this.#check()) return false;
        progress.saveCustom(this.level);
        audio.play('goal');
        toast(this, this.level.solution ? EDITOR.saved : EDITOR.savedNoSolution, COLORS.green);
        return true;
    }

    #export() {
        if (!this.#check()) return;
        const {tested, ...level} = this.level;
        const blob = new Blob([JSON.stringify(level, null, 2)], {type: 'application/json'});
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${level.id}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        if (!level.solution) toast(this, EDITOR.exportTip, COLORS.orange);
    }

    #import() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = async () => {
            const file = input.files?.[0];
            if (!file) return;
            try {
                const level = JSON.parse(await file.text());
                const errors = validateLevel(level);
                if (errors.length) throw new Error(errors.slice(0, 3).join('\n'));
                if (progress.customLevels.some(l => l.id === level.id)) level.id = `${level.id}-${Date.now().toString(36)}`;
                progress.saveCustom(level);
                this.manager.go(EditorScene, {level});
            } catch (e) {
                audio.play('error');
                this.addChild(new Dialog({title: EDITOR.openFailed, message: String(e.message ?? e), buttons: [{label: EDITOR.ok}]}));
            }
        };
        input.click();
    }

    #exit() {
        const saved = progress.customLevels.find(l => l.id === this.level.id);
        const current = JSON.stringify(this.#sync());
        const {tested, ...savedLevel} = saved ?? {};
        const {tested: _t, ...currentLevel} = JSON.parse(current);
        const leave = () => this.manager.go(LevelSelectScene, {tab: 'custom'});
        if (saved && JSON.stringify(savedLevel) === JSON.stringify(currentLevel)) return leave();
        this.addChild(new Dialog({
            title: EDITOR.askSave,
            buttons: [
                {label: EDITOR.no, color: COLORS.grey, dark: COLORS.greyDark, onTap: leave},
                {label: EDITOR.yes, color: COLORS.green, dark: COLORS.greenDark, onTap: () => { if (this.#save()) leave(); }}
            ]
        }));
    }

    update(dt) {
        this.board.update(dt);
    }
}

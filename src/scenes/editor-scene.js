import {Container, Graphics} from "pixi.js";
import {BOARD_X, BOARD_Y, DESIGN_WIDTH, PANEL_HEIGHT, PANEL_WIDTH, PANEL_X, PANEL_Y} from "../constants/constants.js";
import {Board, itemKey} from "../game/board.js";
import {progress} from "../game/progress.js";
import {validateLevel} from "../levels/validate.js";
import {getPart} from "../sim/parts.js";
import {ACCEPT_NAMES, PART_NAMES, PIPE_COLOR_NAMES, BELT_HINTS} from "../i18n/uk.js";
import {PIPE_COLORS} from "../parts/pipe/pipe.js";
import {PIPE_LOOKS} from "../parts/pipe/pipe.view.js";
import {partIcon} from "../view/part-views.js";
import {COLORS, THEMES, text} from "../ui/theme.js";
import {Dialog, panel, stepToast, toast, UIButton, destroyDeep} from "../ui/widgets.js";
import {audio} from "../audio/audio.js";
import {LevelSelectScene} from "./level-select-scene.js";
import {PlayScene} from "./play-scene.js";

const PALETTE = [
    {type: 'ball'}, {type: 'heavyBall'}, {type: 'bouncyBall'},
    {type: 'crate'}, {type: 'domino'}, {type: 'balloon'},
    {type: 'plank', params: {len: 260}}, {type: 'plank', params: {len: 420}}, {type: 'wall'},
    {type: 'trampoline'}, {type: 'seesaw'}, {type: 'fan'},
    {type: 'conveyor'}, {type: 'spikes'}, {type: 'basket'},
    {type: 'button'}, {type: 'lamp'}, {type: 'star'},
    {type: 'rope'}, {type: 'scissors'}, {type: 'pipe'},
    {type: 'pulley'}, {type: 'hoist'}, {type: 'spring'},
    {type: 'ramp'}, {type: 'ramp', params: {dir: -1}},
    {type: 'battery'}, {type: 'wire', params: {len: 200}}, {type: 'wire', params: {len: 400}},
    {type: 'switch'}, {type: 'pushButton'}, {type: 'bulb'}, {type: 'motor'}, {type: 'magnet'},
    {type: 'gear', params: {r: 40}}, {type: 'gear', params: {r: 70}}, {type: 'rack'}, {type: 'belt'},
    {type: 'paddleWheel'}, {type: 'conveyor', params: {driven: true}},
    {type: 'winch'}, {type: 'gate'}, {type: 'drawbridge'}, {type: 'drawbridge', params: {dir: -1}}
];
// Parts that make sense in the player's inventory.
const INVENTORY_TYPES = PALETTE.filter(p => !['basket', 'star', 'spikes', 'lamp', 'button', 'wall', 'bulb', 'gate', 'drawbridge', 'winch'].includes(p.type));

// Where the part grid and the properties of the selected part start in the panel.
const GRID_Y = 84, PROPS_Y = 630;

const SIZE_LABELS = {len: 'Довжина', w: 'Ширина', h: 'Висота', left: 'Ліва', right: 'Права'};
const ACCEPT_CYCLE = ['ball', 'crate', 'balloon', 'metal', 'any'];
const THEME_NAMES = Object.keys(THEMES);

export const newLevel = () => ({
    id: `my-${Date.now().toString(36)}`,
    name: 'Мій рівень',
    goal: "Закинь м'яч у кошик.",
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

        this.board = new Board({
            stage: manager.app.stage, level, editor: true,
            isOverPanel: g => this.toLocal(g).x > PANEL_X - 10
        });
        this.board.position.set(BOARD_X, BOARD_Y);
        this.board.linksLayer.visible = true;
        this.addChild(this.board);
        this.board.events.on('select', () => this.#renderProps());
        this.beltHint = {};
        this.board.events.on('belt', step => stepToast(this, this.beltHint, BELT_HINTS[step], step === 'far' ? COLORS.red : COLORS.orange));
        this.board.events.on('changed', () => { delete this.level.solution; this.#sync(); });
        this.board.events.on('link', ok => toast(this, ok ? "Зв'язок змінено" : 'Кнопка керує лише вентилятором, конвеєром, лампою, ножицями, пружиною або вимикачем', ok ? COLORS.green : COLORS.red));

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
        this.subtitle = text('Редактор · натисни на назву, щоб змінити', {size: 24, color: 0xc7d2fe, weight: '700', align: 'left'});
        this.subtitle.position.set(162, 104);
        this.addChild(this.subtitle);
        this.#updateTitle();

        const buttons = [
            {icon: 'text', label: 'Текст', onTap: () => this.#editTexts()},
            {icon: 'palette', label: 'Тема', onTap: () => this.#cycleTheme()},
            {icon: 'flask', label: 'Тест', color: COLORS.green, dark: COLORS.greenDark, onTap: () => this.#test()},
            {icon: 'save', label: 'Зберегти', color: COLORS.blue, dark: COLORS.blueDark, onTap: () => this.#save()},
            {icon: 'export', label: 'Експорт', color: COLORS.orange, dark: COLORS.orangeDark, onTap: () => this.#export()},
            {icon: 'import', label: 'Імпорт', color: COLORS.orange, dark: COLORS.orangeDark, onTap: () => this.#import()}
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
        [['parts', 'Деталі'], ['inventory', 'Гравцю']].forEach(([key, label], i) => {
            const active = this.tab === key;
            const b = new UIButton({
                label, width: 112, height: 56, size: 22,
                color: active ? COLORS.primary : 0xe0e7ff, dark: active ? COLORS.primaryDark : 0xc7d2fe,
                textColor: active ? COLORS.white : COLORS.primaryDark,
                onTap: () => { this.tab = key; this.#renderTabs(); this.#renderGrid(); }
            });
            b.position.set(66 + i * 122, 40);
            this.tabsBox.addChild(b);
        });
    }

    #renderGrid() {
        this.gridBox.removeChildren().forEach(destroyDeep);
        // Columns centred in the panel, small enough for every part to fit above the properties:
        // five narrower ones once four would not fit.
        const cols = PALETTE.length > 36 ? 5 : 4, cell = cols === 5 ? 44 : 54, gap = 6;
        const left = (PANEL_WIDTH - 16 - cols * cell - (cols - 1) * gap) / 2;
        const rows = n => Math.ceil(n / cols);
        if (this.tab === 'parts') {
            PALETTE.forEach((item, i) => {
                const c = this.#cell(item, cell);
                c.position.set(left + (i % cols) * (cell + gap), Math.floor(i / cols) * (cell + gap));
                c.eventMode = 'static';
                c.cursor = 'grab';
                c.on('pointerdown', e => this.board.dragNew(item.type, item.params, e.global));
                this.gridBox.addChild(c);
            });
            const helpY = rows(PALETTE.length) * (cell + gap) + 8;
            if (helpY < PROPS_Y - GRID_Y - 24) {
                const help = text('Тягни деталь на поле', {size: 20, color: COLORS.inkSoft, weight: '700'});
                help.position.set(PANEL_WIDTH / 2 - 8, helpY);
                this.gridBox.addChild(help);
            }
        } else {
            const inv = this.level.inventory ?? (this.level.inventory = []);
            // Row: the cell and its −/+ buttons; tighter when there are many rows.
            const invRow = Math.min(cell + gap + 22, Math.floor((PROPS_Y - GRID_Y) / rows(INVENTORY_TYPES.length)));
            INVENTORY_TYPES.forEach((item, i) => {
                const key = itemKey(item.type, item.params);
                const entry = inv.find(e => itemKey(e.type, e.params) === key);
                const c = this.#cell(item, cell, entry?.count ?? 0);
                c.position.set(left + (i % cols) * (cell + gap), Math.floor(i / cols) * invRow);
                const bw = Math.min(25, cell / 2 - 1);
                const minus = new UIButton({icon: 'minus', width: bw, height: 22, iconSize: 14, color: COLORS.red, dark: COLORS.redDark, onTap: () => this.#changeInventory(item, -1)});
                const plus = new UIButton({icon: 'plus', width: bw, height: 22, iconSize: 14, color: COLORS.green, dark: COLORS.greenDark, onTap: () => this.#changeInventory(item, 1)});
                minus.position.set(bw / 2, cell + 11);
                plus.position.set(cell - bw / 2, cell + 11);
                c.addChild(minus, plus);
                this.gridBox.addChild(c);
            });
            const helpY = rows(INVENTORY_TYPES.length) * invRow + 16;
            if (helpY < PROPS_Y - GRID_Y - 24) {
                const help = text('Що гравець зможе поставити', {size: 20, color: COLORS.inkSoft, weight: '700', wrap: PANEL_WIDTH - 20});
                help.position.set(PANEL_WIDTH / 2 - 8, helpY);
                this.gridBox.addChild(help);
            }
        }
    }

    #cell(item, size, count) {
        const c = new Container();
        const active = count === undefined || count > 0;
        c.addChild(new Graphics().roundRect(0, 0, size, size, 14).fill(active ? 0xeef2ff : 0xf8fafc).stroke({width: 2, color: 0xc7d2fe}));
        const icon = partIcon(item.type, item.params, size - 20);
        icon.position.set(size / 2, size / 2);
        icon.alpha = active ? 1 : 0.4;
        c.addChild(icon);
        if (count !== undefined) {
            const badge = new Graphics().circle(size - 12, 12, 15).fill(count ? COLORS.primary : COLORS.grey);
            const t = text(String(count), {size: 18, color: COLORS.white});
            t.position.set(size - 12, 12);
            c.addChild(badge, t);
        }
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
        box.addChild(new Graphics().moveTo(20, 0).lineTo(PANEL_WIDTH - 20, 0).stroke({width: 2, color: 0xe2e8f0}));
        const spec = this.board.spec(this.board.selectedId);
        if (!spec) {
            const t = text('Натисни на деталь на полі, щоб змінити її', {size: 22, color: COLORS.inkSoft, weight: '700', wrap: PANEL_WIDTH - 40});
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
        if (def.rotatable) {
            actions.push({icon: 'rotateL', onTap: () => this.board.rotateSelected(-15)});
            actions.push({icon: 'rotateR', onTap: () => this.board.rotateSelected(15)});
        }
        for (const key of def.resizable ?? []) {
            const v = spec.params[key];
            actions.push({icon: 'minus', label: SIZE_LABELS[key], onTap: () => set({[key]: Math.max(20, v - 20)})});
            actions.push({icon: 'plus', label: `${v}`, onTap: () => set({[key]: Math.min(1600, v + 20)})});
        }
        if (spec.type === 'drawbridge') actions.push({label: spec.params.dir > 0 ? 'Шарнір ←' : 'Шарнір →', onTap: () => set({dir: -spec.params.dir})});
        if (spec.type === 'ramp') actions.push({label: spec.params.dir > 0 ? 'Стрибок →' : '← Стрибок', onTap: () => set({dir: -spec.params.dir})});
        if (spec.type === 'spring') {
            actions.push({label: spec.params.touch ? 'Від дотику' : 'Від кнопки', wide: true, color: spec.params.touch ? COLORS.green : COLORS.orange, onTap: () => set({touch: !spec.params.touch})});
        }
        if (spec.type === 'conveyor') {
            actions.push({label: spec.params.driven ? 'Від приводу' : 'Свій мотор', wide: true, color: spec.params.driven ? COLORS.orange : COLORS.primary, onTap: () => set({driven: !spec.params.driven})});
            if (!spec.params.driven) actions.push({label: spec.params.dir > 0 ? 'Вправо →' : '← Вліво', onTap: () => set({dir: -spec.params.dir})});
        }
        if (spec.type === 'belt') actions.push({label: spec.cross ? 'Навхрест ✕' : 'Прямий', wide: true, color: spec.cross ? COLORS.orange : COLORS.primary, onTap: () => this.board.toggleCross()});
        if (spec.type === 'gear') actions.push({label: spec.params.r >= 70 ? 'Велика' : 'Мала', onTap: () => set({r: spec.params.r >= 70 ? 40 : 70})});
        if (spec.type === 'motor') actions.push({label: spec.params.dir > 0 ? 'Крутить ↻' : 'Крутить ↺', onTap: () => set({dir: -spec.params.dir})});
        if (['fan', 'conveyor', 'lamp', 'switch'].includes(spec.type) && !spec.params.driven) {
            actions.push({label: spec.params.on ? 'Увімкн.' : 'Вимкн.', color: spec.params.on ? COLORS.green : COLORS.grey, onTap: () => set({on: !spec.params.on})});
        }
        if (['lamp', 'button', 'bulb'].includes(spec.type)) {
            actions.push({label: spec.params.goal ? 'Ціль ✓' : 'Не ціль', color: spec.params.goal ? COLORS.green : COLORS.grey, onTap: () => set({goal: !spec.params.goal})});
        }
        if (spec.type === 'button') {
            actions.push({icon: 'link', label: "Зв'язок", color: COLORS.orange, onTap: () => {
                this.board.startLink(spec.id);
                toast(this, 'Тепер натисни на вентилятор, конвеєр, лампу, ножиці, пружину або вимикач', COLORS.orange);
            }});
        }
        if (spec.type === 'basket') {
            const next = ACCEPT_CYCLE[(ACCEPT_CYCLE.indexOf(spec.params.accept) + 1) % ACCEPT_CYCLE.length];
            actions.push({label: `Для: ${ACCEPT_NAMES[spec.params.accept]}`, wide: true, onTap: () => set({accept: next})});
        }
        if (spec.type === 'pipe') {
            const look = PIPE_LOOKS[spec.params.color];
            actions.push({label: PIPE_COLOR_NAMES[spec.params.color], wide: true, color: look.fill, dark: look.dark, onTap: () => set({color: (spec.params.color + 1) % PIPE_COLORS})});
        }
        if (spec.type === 'seesaw') {
            const labels = {'-1': 'Нахил ←', '0': 'Рівно', '1': 'Нахил →'};
            actions.push({label: labels[spec.params.tilt], onTap: () => set({tilt: spec.params.tilt >= 1 ? -1 : spec.params.tilt + 1})});
        }
        actions.push({icon: 'trash', label: 'Видалити', color: COLORS.red, wide: true, onTap: () => this.board.deleteSelected()});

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

    #rename() {
        const name = prompt('Назва рівня', this.level.name);
        if (name?.trim()) {
            this.level.name = name.trim().slice(0, 40);
            this.#updateTitle();
        }
    }

    #editTexts() {
        const goal = prompt('Завдання (показується вгорі)', this.level.goal ?? '');
        if (goal !== null) this.level.goal = goal.trim();
        const intro = prompt('Вступ (показується на початку, можна залишити порожнім)', this.level.intro ?? '');
        if (intro !== null) this.level.intro = intro.trim();
        const hint = prompt('Підказка (кнопка «?»)', this.level.hint ?? '');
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
            this.addChild(new Dialog({title: 'Є проблеми', message: errors.slice(0, 4).join('\n'), buttons: [{label: 'Добре'}]}));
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
        toast(this, this.level.solution ? 'Збережено' : 'Збережено. Пройди рівень у «Тесті», щоб записати розв\'язок', COLORS.green);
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
        if (!level.solution) toast(this, 'Порада: пройди рівень у «Тесті» перед експортом', COLORS.orange);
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
                this.addChild(new Dialog({title: 'Не вдалося відкрити', message: String(e.message ?? e), buttons: [{label: 'Добре'}]}));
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
            title: 'Зберегти рівень?',
            buttons: [
                {label: 'Ні', color: COLORS.grey, dark: COLORS.greyDark, onTap: leave},
                {label: 'Так', color: COLORS.green, dark: COLORS.greenDark, onTap: () => { if (this.#save()) leave(); }}
            ]
        }));
    }

    update(dt) {
        this.board.update(dt);
    }
}

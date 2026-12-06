import {Container, Graphics} from "pixi.js";
import {gsap} from "gsap";
import {DESIGN_WIDTH} from "../constants/constants.js";
import {progress} from "../game/progress.js";
import {COLORS, text} from "../ui/theme.js";
import {destroyDeep, Dialog, drawIcon, gearShape, panel, starShape, UIButton} from "../ui/widgets.js";
import {gearsOf} from "../levels/difficulty.js";
import {audio} from "../audio/audio.js";
import {newLevel} from "./editor-scene.js";

const CARD_W = 320, CARD_H = 230, COLS = 5, PER_PAGE = 10;

/** Level grid with two tabs: built-in levels and the player's own levels. */
export class LevelSelectScene extends Container {
    constructor(manager, {tab = 'builtin', page = 0} = {}) {
        super();
        this.manager = manager;
        this.tab = progress.demo ? 'builtin' : tab;
        this.page = page;

        const back = new UIButton({icon: 'home', width: 100, height: 96, onTap: () => this.#goMenu()});
        back.position.set(90, 80);
        this.addChild(back);

        const title = text('Обери рівень', {size: 64, color: COLORS.white, stroke: COLORS.primaryDark});
        title.position.set(DESIGN_WIDTH / 2, 80);
        this.addChild(title);

        this.tabs = new Container();
        this.tabs.position.set(DESIGN_WIDTH / 2, 200);
        this.addChild(this.tabs);
        this.grid = this.addChild(new Container());
        const columns = progress.demo ? progress.builtinLevels.length : COLS;
        this.grid.position.set(DESIGN_WIDTH / 2 - (columns * (CARD_W + 30) - 30) / 2, 290);
        this.pager = this.addChild(new Container());
        this.render();
    }

    async #goMenu() {
        const {MenuScene} = await import('./menu-scene.js');
        this.manager.go(MenuScene);
    }

    render() {
        this.tabs.removeChildren().forEach(destroyDeep);
        const tabs = progress.demo ? [] : [['builtin', 'Лабораторія'], ['custom', 'Мої рівні']];
        tabs.forEach(([key, label], i) => {
            const active = this.tab === key;
            const b = new UIButton({
                label, width: 330, height: 80, size: 34,
                color: active ? COLORS.white : COLORS.primary, dark: active ? 0xc7d2fe : COLORS.primaryDark,
                textColor: active ? COLORS.primaryDark : COLORS.white,
                onTap: () => { this.tab = key; this.page = 0; this.render(); }
            });
            b.x = (i - 0.5) * 360;
            this.tabs.addChild(b);
        });

        this.grid.removeChildren().forEach(destroyDeep);
        this.pager.removeChildren().forEach(destroyDeep);
        const levels = progress.builtinLevels;
        const items = this.tab === 'builtin'
            ? levels.map((level, i) => ({level, index: i, locked: !progress.isUnlocked(levels, i)}))
            : [{create: true}, ...progress.customLevels.map((level, i) => ({level, index: i, custom: true}))];
        const pages = Math.max(1, Math.ceil(items.length / PER_PAGE));
        this.page = Math.min(this.page, pages - 1);
        items.slice(this.page * PER_PAGE, (this.page + 1) * PER_PAGE).forEach((item, i) => {
            const card = item.create ? this.#createCard() : this.#card(item);
            card.position.set((i % COLS) * (CARD_W + 30), Math.floor(i / COLS) * (CARD_H + 40));
            this.grid.addChild(card);
            gsap.from(card, {alpha: 0, y: card.y + 30, duration: 0.3, delay: i * 0.03});
        });
        if (pages > 1) {
            const prev = new UIButton({icon: 'back', width: 100, height: 84, onTap: () => { this.page = (this.page + pages - 1) % pages; this.render(); }});
            const next = new UIButton({icon: 'next', width: 100, height: 84, onTap: () => { this.page = (this.page + 1) % pages; this.render(); }});
            const label = text(`${this.page + 1} / ${pages}`, {size: 34, color: COLORS.white});
            prev.position.set(DESIGN_WIDTH / 2 - 140, 860);
            next.position.set(DESIGN_WIDTH / 2 + 140, 860);
            label.position.set(DESIGN_WIDTH / 2, 860);
            this.pager.addChild(prev, next, label);
        }
        if (this.tab === 'custom') {
            const hint = text('Створи свій рівень у редакторі, перевір його й збережи. Експорт дає JSON-файл, який можна додати в гру.', {
                size: 26, color: 0xc7d2fe, weight: '600', wrap: 1400
            });
            hint.position.set(DESIGN_WIDTH / 2, 990);
            this.pager.addChild(hint);
        }
    }

    #card({level, index, locked, custom}) {
        const c = new Container();
        c.addChild(panel(CARD_W, CARD_H, {color: locked ? 0xd6dcef : COLORS.panel}));
        const num = text(custom ? '★' : String(index + 1), {size: 64, color: locked ? COLORS.grey : COLORS.primary});
        num.position.set(CARD_W / 2, 78);
        c.addChild(num);
        this.#gears(c, gearsOf(level), locked);
        const name = text(level.name ?? 'Без назви', {size: 28, color: locked ? COLORS.greyDark : COLORS.ink, wrap: CARD_W - 30});
        name.position.set(CARD_W / 2, 134);
        c.addChild(name);
        if (locked) {
            const lock = drawIcon(new Graphics(), 'lock', 40, COLORS.greyDark);
            lock.position.set(CARD_W / 2, 190);
            c.addChild(lock);
        } else {
            const stars = progress.stars(level.id);
            for (let i = 0; i < 3; i++) {
                const s = starShape(new Graphics(), 20, i < stars ? COLORS.yellow : 0xe2e8f0, i < stars ? COLORS.orange : 0xcbd5e1);
                s.position.set(CARD_W / 2 + (i - 1) * 50, 192);
                c.addChild(s);
            }
        }
        c.eventMode = 'static';
        c.cursor = locked ? 'not-allowed' : 'pointer';
        c.on('pointertap', async () => {
            if (locked) return audio.play('error');
            audio.play('click');
            const {PlayScene} = await import('./play-scene.js');
            if (this.manager.current !== this) return;
            const list = custom ? progress.customLevels : progress.builtinLevels;
            this.manager.go(PlayScene, {level: list[index], list, index, custom});
        });
        if (custom) {
            const edit = new UIButton({icon: 'edit', width: 64, height: 60, color: COLORS.orange, dark: COLORS.orangeDark, onTap: () => this.#edit(level)});
            edit.position.set(CARD_W - 44, 40);
            const del = new UIButton({icon: 'trash', width: 64, height: 60, color: COLORS.red, dark: COLORS.redDark, onTap: () => this.#delete(level)});
            del.position.set(44, 40);
            for (const b of [edit, del]) b.on('pointertap', e => e.stopPropagation());
            c.addChild(edit, del);
        }
        return c;
    }

    /** Difficulty: 1–5 gears along the top of a card. */
    #gears(card, count, locked) {
        const [on, off] = locked ? [COLORS.greyDark, 0xbfc8dd] : [COLORS.primary, 0xe2e8f0];
        for (let i = 0; i < 5; i++) {
            const g = gearShape(new Graphics(), 14, i < count ? on : off);
            g.position.set(CARD_W / 2 + (i - 2) * 34, 28);
            g.rotation = i * 0.35;
            card.addChild(g);
        }
    }

    #createCard() {
        const c = new Container();
        const g = new Graphics().roundRect(0, 0, CARD_W, CARD_H, 28).fill({color: 0xffffff, alpha: 0.12})
            .stroke({width: 4, color: 0xffffff, alpha: 0.6});
        c.addChild(g);
        const plus = drawIcon(new Graphics(), 'plus', 70);
        plus.position.set(CARD_W / 2, 90);
        c.addChild(plus);
        const t = text('Новий рівень', {size: 32, color: COLORS.white});
        t.position.set(CARD_W / 2, 170);
        c.addChild(t);
        c.eventMode = 'static';
        c.cursor = 'pointer';
        c.on('pointertap', () => {
            audio.play('click');
            this.#edit(newLevel());
        });
        return c;
    }

    async #edit(level) {
        const {EditorScene} = await import('./editor-scene.js');
        this.manager.go(EditorScene, {level: structuredClone(level)});
    }

    #delete(level) {
        this.addChild(new Dialog({
            title: 'Видалити рівень?',
            message: `«${level.name}» буде видалено назавжди.`,
            buttons: [
                {label: 'Ні', color: COLORS.grey, dark: COLORS.greyDark},
                {
                    label: 'Видалити', color: COLORS.red, dark: COLORS.redDark,
                    onTap: () => { progress.deleteCustom(level.id); this.render(); }
                }
            ]
        }));
    }
}

import {Container, Graphics} from "pixi.js";
import {gsap} from "gsap";
import {BOARD_SCALE, BOARD_X, BOARD_Y, DESIGN_WIDTH, PANEL_HEIGHT, PANEL_WIDTH, PANEL_X, PANEL_Y} from "../constants/constants.js";
import {Board} from "../game/board.js";
import {progress} from "../game/progress.js";
import {PART_NAMES, ATTACH_HINTS, levelText, UI} from "../i18n/index.js";
import {partIcon} from "../view/part-views.js";
import {COLORS, text} from "../ui/theme.js";
import {victorySparks, Dialog, panel, starShape, stepToast, toast, UIButton, destroyDeep} from "../ui/widgets.js";
import {audio} from "../audio/audio.js";
import {LevelSelectScene} from "./level-select-scene.js";

/**
 * Playing a level. With {test: true} it is a test run from the editor:
 * winning records the player's layout as the level's solution.
 */
export class PlayScene extends Container {
    constructor(manager, {level, list = [], index = 0, custom = false, test = false}) {
        super();
        this.manager = manager;
        this.level = level;
        this.list = list;
        this.index = index;
        this.custom = custom;
        this.test = test;

        this.#topBar();
        this.board = new Board({
            stage: manager.app.stage, level, editor: false,
            isOverPanel: g => this.toLocal(g).x > PANEL_X - 10
        });
        this.board.position.set(BOARD_X, BOARD_Y);
        this.board.scale.set(BOARD_SCALE);
        this.addChild(this.board);
        this.#panel();
        this.board.events.on('inventory', () => this.#renderInventory());
        this.attachHint = {};
        this.board.events.on('attach', ({type, step}) =>
            stepToast(this, this.attachHint, ATTACH_HINTS[type]?.[step], step === 'far' || step === 'busy' ? COLORS.red : COLORS.orange));
        this.board.events.on('win', r => this.#win(r));
        this.#renderInventory();

        this.onKey = e => this.#key(e);
        window.addEventListener('keydown', this.onKey);

        if (level.intro && (test || !progress.introSeen(level.id))) {
            setTimeout(() => this.#showText(this.#text('name'), this.#text('intro'), UI.letsGo), 350);
            if (!test) progress.markIntroSeen(level.id);
        }
    }

    /** A level text in the current language (built-in levels only are translated). */
    #text(key) {
        return levelText(this.level, key, !this.custom && !this.test);
    }

    destroy(options) {
        window.removeEventListener('keydown', this.onKey);
        super.destroy(options);
    }

    #topBar() {
        const back = new UIButton({icon: this.test ? 'back' : 'home', width: 100, height: 96, onTap: () => this.#exit()});
        back.position.set(80, 72);
        this.addChild(back);

        const label = this.test ? UI.test : (this.custom ? UI.myLevel : UI.level(this.index + 1));
        const title = text(`${label}: ${this.#text('name')}`, {size: 44, color: COLORS.white, align: 'left'});
        title.position.set(160, 46);
        this.addChild(title);
        const goal = text(this.#text('goal') ?? '', {size: 30, color: 0xe0e7ff, weight: '700', align: 'left'});
        goal.position.set(162, 102);
        this.addChild(goal);

        const buttons = [
            {icon: 'hint', color: COLORS.orange, dark: COLORS.orangeDark, onTap: () => this.#showText(UI.hint, this.#text('hint') || this.#text('goal') || UI.hintDefault, UI.gotIt)},
            {icon: 'trash', color: COLORS.primary, dark: COLORS.primaryDark, onTap: () => this.#clear()},
            {icon: progress.settings.sound ? 'sound' : 'mute', color: COLORS.blue, dark: COLORS.blueDark, onTap: () => {
                audio.toggle('sound');
                this.soundBtn.set({icon: progress.settings.sound ? 'sound' : 'mute'});
            }}
        ];
        buttons.forEach((b, i) => {
            const btn = new UIButton({width: 96, height: 96, ...b});
            btn.position.set(DESIGN_WIDTH - 80 - (buttons.length - 1 - i) * 120, 72);
            this.addChild(btn);
            if (i === 2) this.soundBtn = btn;
        });
    }

    #panel() {
        const p = new Container();
        p.position.set(PANEL_X, PANEL_Y);
        p.addChild(panel(PANEL_WIDTH, PANEL_HEIGHT, {alpha: 0.95}));
        const title = text(UI.parts, {size: 36, color: COLORS.primaryDark});
        title.position.set(PANEL_WIDTH / 2, 44);
        p.addChild(title);
        this.invList = p.addChild(new Container());
        this.invList.position.set(0, 90);
        this.runBtn = new UIButton({
            label: UI.start, icon: 'play', width: PANEL_WIDTH - 30, height: 120, size: 40,
            color: COLORS.green, dark: COLORS.greenDark, sound: null,
            onTap: () => this.#toggleRun()
        });
        this.runBtn.position.set(PANEL_WIDTH / 2, PANEL_HEIGHT - 80);
        p.addChild(this.runBtn);
        this.addChild(p);
        this.panelBox = p;
    }

    #renderInventory() {
        this.invList.removeChildren().forEach(destroyDeep);
        const items = this.board.inventory;
        if (!items.length) {
            const t = text(UI.nothingHere, {size: 26, color: COLORS.inkSoft, wrap: PANEL_WIDTH - 40, weight: '700'});
            t.position.set(PANEL_WIDTH / 2, 80);
            this.invList.addChild(t);
        }
        const compact = items.length > 5;
        const h = Math.min(140, (PANEL_HEIGHT - 260) / Math.max(1, items.length));
        const cardHeight = h - (compact ? 8 : 12);
        const cardWidth = PANEL_WIDTH - 28;
        const labelX = cardWidth - (compact ? 76 : 56);
        const nameWidth = 2 * (cardWidth - labelX - 10);
        items.forEach((item, i) => {
            const card = new Container();
            card.position.set(14, i * h);
            const empty = item.count <= 0;
            card.addChild(new Graphics().roundRect(0, 0, cardWidth, cardHeight, compact ? 14 : 20)
                .fill(empty ? 0xf1f5f9 : 0xeef2ff).stroke({width: 3, color: empty ? 0xe2e8f0 : 0xc7d2fe}));
            const icon = partIcon(item.type, item.params, Math.min(compact ? 48 : 90, cardHeight - 18));
            icon.position.set(compact ? 36 : 62, cardHeight / 2);
            if (compact) {
                const bounds = icon.getLocalBounds();
                icon.scale.set(Math.min(icon.scale.x, 48 / bounds.width, (cardHeight - 10) / bounds.height));
                icon.position.set(36 - (bounds.x + bounds.width / 2) * icon.scale.x,
                    cardHeight / 2 - (bounds.y + bounds.height / 2) * icon.scale.y);
            }
            icon.alpha = empty ? 0.35 : 1;
            card.addChild(icon);
            const count = text(`×${item.count}`, {size: compact ? 24 : 38, color: empty ? COLORS.grey : COLORS.primaryDark});
            count.position.set(labelX, cardHeight / 2 - (compact ? 11 : 22));
            card.addChild(count);
            const name = text(PART_NAMES[item.type], {
                size: compact ? 16 : 18, color: COLORS.inkSoft, weight: '700', wrap: compact ? 0 : nameWidth
            });
            if (name.width > nameWidth) name.scale.set(nameWidth / name.width);
            name.position.set(labelX, cardHeight / 2 + (compact ? 15 : 25));
            card.addChild(name);
            card.eventMode = 'static';
            card.cursor = empty ? 'default' : 'grab';
            card.on('pointerdown', e => {
                if (empty || this.board.mode !== 'build') return;
                this.board.dragNew(item.type, item.params, e.global, item);
            });
            this.invList.addChild(card);
        });
    }

    #toggleRun() {
        if (this.board.mode === 'build') {
            audio.play('start');
            this.board.start();
            this.runBtn.set({label: UI.stop, icon: 'stop', color: COLORS.red, dark: COLORS.redDark});
            this.invList.alpha = 0.5;
        } else {
            audio.play('stop');
            this.board.stop();
            this.runBtn.set({label: UI.start, icon: 'play', color: COLORS.green, dark: COLORS.greenDark});
            this.invList.alpha = 1;
        }
    }

    #clear() {
        if (this.board.mode === 'run') this.#toggleRun();
        this.board.clearPlaced();
    }

    #key(e) {
        if (this.children.some(c => c instanceof Dialog)) return;
        if (e.code === 'Space') {
            e.preventDefault();
            this.#toggleRun();
        } else if (e.code === 'Delete' || e.code === 'Backspace') this.board.deleteSelected();
        else if (e.code === 'KeyR') this.board.rotateSelected(e.shiftKey ? -15 : 15);
    }

    #showText(title, message, button) {
        this.addChild(new Dialog({title, message, buttons: [{label: button, color: COLORS.green, dark: COLORS.greenDark}]}));
    }

    #win({rating}) {
        audio.play('win');
        const run = this.board.sim;
        if (this.test) {
            this.level.solution = this.board.placedData();
            this.level.tested = true;
        } else {
            progress.complete(this.level.id, rating);
        }
        setTimeout(() => {
            if (this.destroyed || this.manager.current !== this || this.board.sim !== run) return;
            const stars = new Container();
            for (let i = 0; i < 3; i++) {
                const s = starShape(new Graphics(), 50, i < rating ? COLORS.yellow : 0xe2e8f0, i < rating ? COLORS.orange : 0xcbd5e1);
                s.x = (i - 1) * 130;
                s.y = i === 1 ? -10 : 10;
                stars.addChild(s);
                if (i < rating) gsap.from(s.scale, {
                    x: 0, y: 0, duration: 0.5, delay: 0.3 + i * 0.25, ease: 'back.out(3)',
                    onStart: () => audio.play('star'),
                    onComplete: i === 2 ? () => {
                        victorySparks(stars, -164, 10);
                        victorySparks(stars, 164, 10);
                    } : undefined
                });
            }
            const next = this.list[this.index + 1];
            const buttons = this.test
                ? [{label: UI.toEditor, icon: 'edit', color: COLORS.orange, dark: COLORS.orangeDark, onTap: () => this.#exit()}]
                : [
                    {icon: 'home', color: COLORS.primary, dark: COLORS.primaryDark, onTap: () => this.#exit()},
                    {icon: 'replay', color: COLORS.orange, dark: COLORS.orangeDark, onTap: () => this.#toggleRun()},
                    ...(next ? [{label: UI.next, icon: 'next', color: COLORS.green, dark: COLORS.greenDark, onTap: () => this.#next()}] : [])
                ];
            this.addChild(new Dialog({
                title: UI.ratings[rating - 1],
                extra: stars,
                extraHeight: 130,
                message: this.test ? UI.testPassed : (next ? null : progress.demo
                    ? UI.demoDone : UI.sectionDone),
                buttons
            }));
        }, 700);
    }

    async #next() {
        this.manager.go(PlayScene, {level: this.list[this.index + 1], list: this.list, index: this.index + 1, custom: this.custom});
    }

    async #exit() {
        if (this.test) {
            const {EditorScene} = await import('./editor-scene.js');
            this.manager.go(EditorScene, {level: this.level});
        } else {
            this.manager.go(LevelSelectScene, {tab: this.custom ? 'custom' : 'builtin', page: Math.floor(this.index / 10)});
        }
    }

    update(dt) {
        this.board.update(dt);
    }
}

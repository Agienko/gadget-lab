import {Container, Graphics} from "pixi.js";
import {gsap} from "gsap";
import {DESIGN_HEIGHT, DESIGN_WIDTH} from "../constants/constants.js";
import {Simulation} from "../sim/simulation.js";
import {PartView} from "../view/part-views.js";
import {COLORS, text} from "../ui/theme.js";
import {UIButton} from "../ui/widgets.js";
import {audio} from "../audio/audio.js";
import {progress} from "../game/progress.js";
import {LevelSelectScene} from "./level-select-scene.js";

const DEMO_PARTS = [
    {id: 'p1', type: 'plank', x: 1180, y: 330, angle: 18, params: {len: 360}},
    {id: 'p2', type: 'plank', x: 1460, y: 520, angle: -20, params: {len: 300}},
    {id: 't1', type: 'trampoline', x: 1130, y: 880, angle: 12},
    {id: 'f1', type: 'fan', x: 1820, y: 260, angle: 180},
    {id: 'b1', type: 'basket', x: 1640, y: 960},
    {id: 'w1', type: 'wall', x: 1780, y: 900, params: {w: 40, h: 300}},
    {id: 'c1', type: 'conveyor', x: 1500, y: 760, angle: 0, params: {dir: 1}}
];

/** Title screen with a little machine running in the background. */
export class MenuScene extends Container {
    constructor(manager) {
        super();
        this.manager = manager;

        this.demo = this.addChild(new Container());
        this.demo.position.set(0, 60);
        this.demo.alpha = 0.95;
        this.demoViews = new Map();
        this.sim = new Simulation([], {
            onEvent: (name, p) => {
                if (name === 'bounce') this.demoViews.get(p.inst.id)?.bounce();
            }
        });
        this.sim.engine.world.bodies.forEach(b => b.label === 'bound' && (b.isSensor = true));
        for (const spec of DEMO_PARTS) this.#addDemo(spec);
        this.spawnTimer = 0;
        this.ballN = 0;

        const title = new Container();
        title.position.set(480, 300);
        this.addChild(title);
        const logo = this.#logo();
        logo.position.set(0, -170);
        title.addChild(logo);
        const name = text('Gadget Lab', {size: 150, color: COLORS.white, stroke: COLORS.primaryDark});
        title.addChild(name);
        const sub = text('Лабораторія винахідника', {size: 44, color: 0xe0e7ff, weight: '700'});
        sub.y = 110;
        title.addChild(sub);
        gsap.from(title.scale, {x: 0.7, y: 0.7, duration: 0.8, ease: 'elastic.out(1, 0.5)'});
        gsap.to(logo, {rotation: Math.PI * 2, duration: 12, repeat: -1, ease: 'none'});

        const play = new UIButton({
            label: 'Грати', icon: 'play', width: 440, height: 120, size: 52,
            color: COLORS.green, dark: COLORS.greenDark,
            onTap: () => manager.go(LevelSelectScene, {tab: 'builtin'})
        });
        play.position.set(480, 600);
        this.addChild(play);
        gsap.to(play.scale, {x: 1.04, y: 1.04, duration: 0.9, yoyo: true, repeat: -1, ease: 'sine.inOut'});

        const own = new UIButton({
            label: 'Мої рівні', icon: 'edit', width: 440, height: 100, size: 40,
            color: COLORS.orange, dark: COLORS.orangeDark,
            onTap: () => manager.go(LevelSelectScene, {tab: 'custom'})
        });
        own.position.set(480, 750);
        this.addChild(own);

        this.soundBtn = this.#toggle('sound', 'Звук', 290);
        this.musicBtn = this.#toggle('music', 'Музика', 520);

        if (document.fullscreenEnabled && matchMedia('(pointer: coarse)').matches) {
            const fs = new UIButton({
                icon: 'fullscreen', width: 96, height: 96, color: COLORS.primary, dark: COLORS.primaryDark,
                onTap: () => {
                    if (document.fullscreenElement) document.exitFullscreen();
                    else document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {}));
                }
            });
            fs.position.set(DESIGN_WIDTH - 80, 80);
            this.addChild(fs);
        }

        const credit = text('Збирай машини, запускай і дивись, що вийде!', {size: 28, color: 0xc7d2fe, weight: '600'});
        credit.position.set(480, DESIGN_HEIGHT - 60);
        this.addChild(credit);
    }

    #logo() {
        const g = new Graphics();
        const teeth = 10;
        const pts = [];
        for (let i = 0; i < teeth * 2; i++) {
            const a = i * Math.PI / teeth;
            const r = i % 2 ? 46 : 60;
            pts.push(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r, Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r);
        }
        g.poly(pts).fill(COLORS.yellow).stroke({width: 6, color: COLORS.orangeDark});
        g.circle(0, 0, 20).fill(COLORS.orangeDark);
        return g;
    }

    #toggle(key, label, x) {
        const on = () => progress.settings[key];
        const btn = new UIButton({
            label, icon: key === 'sound' ? (on() ? 'sound' : 'mute') : 'music', width: 210, height: 80, size: 30,
            color: on() ? COLORS.blue : COLORS.grey, dark: on() ? COLORS.blueDark : COLORS.greyDark,
            onTap: () => {
                audio.toggle(key);
                btn.set({
                    icon: key === 'sound' ? (on() ? 'sound' : 'mute') : 'music',
                    color: on() ? COLORS.blue : COLORS.grey, dark: on() ? COLORS.blueDark : COLORS.greyDark
                });
            }
        });
        btn.position.set(x + 85, 880);
        this.addChild(btn);
        return btn;
    }

    #addDemo(spec) {
        const inst = this.sim.addPart(spec);
        const view = new PartView(spec);
        this.demoViews.set(spec.id, view);
        this.demo.addChild(view);
        return inst;
    }

    /** The part of the demo container actually visible in the window (the stage is letterboxed, so it can exceed the design size). */
    #visibleRect() {
        const {width, height} = this.manager.app.renderer.screen;
        const tl = this.demo.toLocal({x: 0, y: 0});
        const br = this.demo.toLocal({x: width, y: height});
        return {left: tl.x, top: tl.y, right: br.x, bottom: br.y};
    }

    #removeDemo(id, fade = false) {
        this.sim.removeInstance(this.sim.get(id));
        this.sim.instances.delete(id);
        const v = this.demoViews.get(id);
        this.demoViews.delete(id);
        if (fade) gsap.to(v, {alpha: 0, duration: 0.3, onComplete: () => v.destroy()});
        else v.destroy();
    }

    update(dt) {
        const MAX_DEMO = 12;
        const dynamic = [...this.demoViews.keys()].filter(id => id.startsWith('demo'));
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
            if (dynamic.length < MAX_DEMO) {
                this.spawnTimer = 1400;
                this.stuckTimer = 0;
                const types = ['ball', 'bouncyBall', 'crate', 'ball'];
                const type = types[this.ballN % types.length];
                const id = `demo${this.ballN++}`;
                this.#addDemo({id, type, x: 1050 + Math.random() * 60, y: -60});
            } else if ((this.stuckTimer = (this.stuckTimer ?? 0) + dt) > 8000) {
                // Rare: parts piled up on screen and spawning has stalled — gently fade the oldest one.
                this.stuckTimer = 0;
                this.#removeDemo(dynamic[0], true);
            }
        }
        this.sim.update(dt);
        // Parts leave only once they are completely outside the visible area (plus a margin for view details).
        const vis = this.#visibleRect();
        const M = 40;
        for (const [id, view] of this.demoViews) {
            const inst = this.sim.get(id);
            if (!inst) continue;
            view.sync(inst, dt);
            if (!inst.def.dynamic) continue;
            const b = inst.body.bounds;
            const gone = b.min.y > vis.bottom + M || b.min.x > vis.right + M || b.max.x < vis.left - M;
            if (gone || inst.state.dead) this.#removeDemo(id, !gone);
        }
    }

    destroy(options) {
        this.sim.destroy();
        super.destroy(options);
    }
}

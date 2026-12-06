import {Container} from "pixi.js";
import {gsap} from "gsap";
import {DESIGN_HEIGHT, DESIGN_WIDTH} from "../constants/constants.js";
import {Simulation} from "../sim/simulation.js";
import {PartView} from "../view/part-views.js";
import {COLORS, text} from "../ui/theme.js";
import {UIButton} from "../ui/widgets.js";
import {audio} from "../audio/audio.js";
import {progress} from "../game/progress.js";
import {LevelSelectScene} from "./level-select-scene.js";
import {RulesScene} from "./rules-scene.js";
import {make} from "../parts/shared/draw.js";
import {drawGear} from "../parts/gear/gear.view.js";
import beltView from "../parts/belt/belt.view.js";
import {toothCount} from "../sim/drive.js";

/**
 * Decorative gear trains in the corners. Each gear either is a driver (`spin`, rad/s)
 * or meshes with an earlier one (`on`: its index, `at`: the direction to it, degrees),
 * or is driven by a belt from an earlier one (`belt`: its index; the pulleys are equal, so same speed).
 * Radii are multiples of 5, so the teeth line up (see toothCount).
 */
const DECOR_GEARS = [
    {x: 30, y: 40, r: 110, spin: 0.35},
    {on: 0, at: 40, r: 50},
    {on: 0, at: 95, r: 35},
    {x: 0, y: 1090, r: 130, spin: -0.25},
    {on: 3, at: -60, r: 55},
    // The title's gear, belted to the small gear in the top-left corner.
    {belt: 1, x: 480, y: 130, r: 55, logo: true}
];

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
    constructor(manager, {preview = false} = {}) {
        super();
        this.manager = manager;

        this.gears = this.#decorGears();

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

        if (preview) return;

        const title = new Container();
        title.position.set(480, 300);
        this.addChild(title);
        const name = text('Gadget Lab', {size: 150, color: COLORS.white, stroke: COLORS.primaryDark});
        title.addChild(name);
        const sub = text('Лабораторія винахідника', {size: 44, color: 0xe0e7ff, weight: '700'});
        sub.y = 110;
        title.addChild(sub);
        gsap.from(title.scale, {x: 0.7, y: 0.7, duration: 0.8, ease: 'elastic.out(1, 0.5)'});
        const logo = this.gears.find(g => g.logo).view;
        gsap.from(logo.scale, {x: 0.6, y: 0.6, duration: 0.8, ease: 'elastic.out(1, 0.5)'});

        const play = new UIButton({
            label: 'Грати', icon: 'play', width: 440, height: 120, size: 52,
            color: COLORS.green, dark: COLORS.greenDark,
            onTap: () => manager.go(LevelSelectScene, {tab: 'builtin'})
        });
        play.position.set(480, 540);
        this.addChild(play);
        gsap.to(play.scale, {x: 1.04, y: 1.04, duration: 0.9, yoyo: true, repeat: -1, ease: 'sine.inOut'});

        if (!progress.demo) {
            const own = new UIButton({
                label: 'Мої рівні', icon: 'edit', width: 440, height: 100, size: 40,
                color: COLORS.orange, dark: COLORS.orangeDark,
                onTap: () => manager.go(LevelSelectScene, {tab: 'custom'})
            });
            own.position.set(480, 671);
            this.addChild(own);
        }

        const rules = new UIButton({
            label: 'Правила', width: 440, height: 88, size: 38,
            onTap: () => manager.go(RulesScene, {back: MenuScene})
        });
        rules.position.set(480, progress.demo ? 671 : 786);
        this.addChild(rules);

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
            fs.position.set(DESIGN_WIDTH - 80, DESIGN_HEIGHT - 80);
            this.addChild(fs);
        }

        const credit = text('Збирай механізми, запускай і дивись, що вийде!', {size: 28, color: 0xc7d2fe, weight: '600'});
        credit.position.set(480, DESIGN_HEIGHT - 60);
        this.addChild(credit);
    }

    /** Builds DECOR_GEARS meshed or belted together; fills this.belts and returns [{view, speed}] for update(). */
    #decorGears() {
        const layer = this.addChild(new Container());
        layer.alpha = 0.9;
        const gears = [];
        this.belts = [];
        for (const spec of DECOR_GEARS) {
            const g = {view: make(drawGear, spec.r), r: spec.r, phase: 0, speed: spec.spin ?? 0, logo: spec.logo};
            if (spec.on !== undefined) {
                // Mesh with the parent: roll the other way, half a tooth out of step so teeth go into gaps.
                const p = gears[spec.on];
                const t = spec.at * Math.PI / 180;
                g.view.position.set(p.view.x + Math.cos(t) * (p.r + spec.r), p.view.y + Math.sin(t) * (p.r + spec.r));
                g.speed = -p.speed * p.r / spec.r;
                g.phase = t + Math.PI + (p.r / spec.r) * (t - p.phase) - Math.PI / toothCount(spec.r);
            } else g.view.position.set(spec.x, spec.y);
            if (spec.belt !== undefined) g.speed = gears[spec.belt].speed;
            g.view.rotation = g.phase;
            layer.addChild(g.view);
            gears.push(g);
        }
        // Belts go on top, so the rubber loop covers the pulleys (as in the game).
        DECOR_GEARS.forEach((spec, i) => spec.belt !== undefined && this.belts.push(this.#belt(layer, gears[spec.belt], gears[i])));
        return gears;
    }

    /** A belt between the pulleys of gears a and b, drawn by the belt part's own view. */
    #belt(layer, a, b) {
        const dx = b.view.x - a.view.x, dy = b.view.y - a.view.y;
        const view = {spec: {len: Math.hypot(dx, dy)}, art: layer.addChild(new Container()), parts: {}};
        view.art.position.set((a.view.x + b.view.x) / 2, (a.view.y + b.view.y) / 2);
        view.art.rotation = Math.atan2(dy, dx);
        beltView.build(view);
        return {view, from: a};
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
        btn.position.set(x + 85, 900);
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
        // The stage may be rotated (portrait phones), so take the bounds of all four corners.
        const pts = [[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => this.demo.toLocal({x, y}));
        const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
        return {left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys)};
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
        for (const g of this.gears) g.view.rotation += g.speed * dt / 1000;
        // Belt pulleys turn with the gears under them (rotation is relative to the belt's own angle).
        for (const {view, from} of this.belts) beltView.sync(view, {state: {turn: from.view.rotation - view.art.rotation}});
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

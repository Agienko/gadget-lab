import {Container, Graphics, Rectangle} from "pixi.js";
import {gsap} from "gsap";
import {getPart, normalizeSpec, rad} from "../sim/parts.js";
import {COLORS} from "../ui/theme.js";
import {killTweensDeep} from "../ui/widgets.js";

/**
 * How every part looks. Everything is drawn with Graphics (no image assets yet).
 * A PartView is placed at its spec in build mode and follows its physics
 * instance while the machine runs.
 */

const WOOD = 0xe3a564, WOOD_DARK = 0xb8773a, WOOD_LIGHT = 0xf3c58d;
const STEEL = 0x64748b, STEEL_DARK = 0x475569, STEEL_LIGHT = 0x94a3b8;

const starPoints = (r, inner, n = 5) => {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
        const a = -Math.PI / 2 + i * Math.PI / n;
        const rr = i % 2 ? inner : r;
        pts.push(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    return pts;
};

const drawBall = (g, r, color, dark, mark) => {
    g.circle(0, 0, r).fill(color).stroke({width: 4, color: dark});
    g.circle(0, 0, r * 0.62).stroke({width: 3, color: mark, alpha: 0.55});
    g.circle(r * 0.62, 0, r * 0.14).fill({color: mark, alpha: 0.9});
    g.circle(-r * 0.32, -r * 0.34, r * 0.22).fill({color: 0xffffff, alpha: 0.45});
};

const drawPlank = (g, len, h, fill = WOOD, dark = WOOD_DARK, light = WOOD_LIGHT) => {
    g.roundRect(-len / 2, -h / 2, len, h, 6).fill(fill).stroke({width: 3, color: dark});
    g.roundRect(-len / 2 + 5, -h / 2 + 3, len - 10, 4, 2).fill({color: light, alpha: 0.9});
    for (let x = -len / 2 + 40; x < len / 2 - 20; x += 70) {
        g.moveTo(x, 1).lineTo(x + 26, 1).stroke({width: 2, color: dark, alpha: 0.35});
    }
    g.circle(-len / 2 + 10, 2, 3).fill(dark);
    g.circle(len / 2 - 10, 2, 3).fill(dark);
};

const ART = {
    ball: g => drawBall(g, 30, 0xef4444, 0xb91c1c, 0xffffff),
    heavyBall: g => {
        g.circle(0, 0, 38).fill(0x334155).stroke({width: 4, color: 0x1e293b});
        g.circle(10, -12, 6).fill(0x0f172a);
        g.circle(-4, -16, 6).fill(0x0f172a);
        g.circle(4, -2, 6).fill(0x0f172a);
        g.circle(-14, -14, 9).fill({color: 0xffffff, alpha: 0.18});
    },
    bouncyBall: g => drawBall(g, 26, 0x22c55e, 0x15803d, 0xfef08a),

    crate: g => {
        g.roundRect(-40, -40, 80, 80, 6).fill(0xe7a249).stroke({width: 5, color: 0xa8641c});
        g.rect(-34, -34, 68, 68).stroke({width: 3, color: 0xa8641c, alpha: 0.7});
        g.moveTo(-32, -32).lineTo(32, 32).stroke({width: 7, color: 0xc27d2c});
        g.moveTo(-32, -32).lineTo(32, 32).stroke({width: 2, color: 0xa8641c, alpha: 0.6});
    },

    domino: g => {
        g.roundRect(-12, -55, 24, 110, 5).fill(0x1e293b).stroke({width: 2, color: 0x0f172a});
        g.moveTo(-8, 0).lineTo(8, 0).stroke({width: 2, color: 0xffffff, alpha: 0.7});
        for (const y of [-34, -18, 18, 34]) g.circle(0, y, 3.5).fill(0xffffff);
        g.roundRect(-9, -51, 5, 100, 2).fill({color: 0xffffff, alpha: 0.12});
    },

    balloon: g => {
        g.moveTo(0, 44).bezierCurveTo(8, 56, -8, 66, 2, 80).stroke({width: 2, color: 0x64748b});
        g.ellipse(0, -2, 38, 44).fill(0xec4899).stroke({width: 3, color: 0xbe185d});
        g.poly([-6, 46, 6, 46, 0, 38]).fill(0xbe185d);
        g.ellipse(-13, -18, 9, 15).fill({color: 0xffffff, alpha: 0.45});
    },

    plank: (g, p) => drawPlank(g, p.len, 22),

    wall: (g, p) => {
        g.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 6).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
        g.roundRect(-p.w / 2 + 4, -p.h / 2 + 4, p.w - 8, Math.min(6, p.h - 8), 3).fill({color: STEEL_LIGHT, alpha: 0.8});
        if (p.w > 60 && p.h > 26) {
            for (let x = -p.w / 2 + 16; x < p.w / 2 - 8; x += 40) g.circle(x, p.h / 2 - 9, 2.5).fill(STEEL_DARK);
        }
    },

    trampoline: g => {
        g.poly([-62, 18, -50, 6, -38, 6, -44, 18]).fill(STEEL_DARK);
        g.poly([62, 18, 50, 6, 38, 6, 44, 18]).fill(STEEL_DARK);
        g.roundRect(-70, 4, 140, 10, 5).fill(STEEL);
        for (let x = -50; x <= 50; x += 25) {
            g.moveTo(x, 4).lineTo(x - 6, 0).lineTo(x + 6, -4).lineTo(x, -8).stroke({width: 3, color: STEEL_LIGHT});
        }
    },
    trampolinePad: g => {
        g.roundRect(-70, -18, 140, 12, 6).fill(0x3b82f6).stroke({width: 3, color: 0x1d4ed8});
        g.roundRect(-62, -16, 124, 3, 2).fill({color: 0xffffff, alpha: 0.5});
    },

    seesawBase: g => {
        g.poly([0, 12, 43, 87, -43, 87]).fill(STEEL_LIGHT).stroke({width: 3, color: STEEL});
    },
    seesawPlank: g => {
        drawPlank(g, 380, 20, 0xf97316, 0xc2410c, 0xfdba74);
        g.circle(0, 0, 8).fill(STEEL_DARK).stroke({width: 2, color: 0x1e293b});
    },

    fan: g => {
        g.roundRect(-35, -50, 70, 100, 14).fill(0x0ea5e9).stroke({width: 4, color: 0x0369a1});
        g.roundRect(-28, -42, 14, 84, 6).fill({color: 0xffffff, alpha: 0.25});
        g.rect(22, -44, 8, 88).fill(0x0369a1);
        for (let y = -36; y <= 36; y += 12) g.moveTo(24, y).lineTo(36, y).stroke({width: 3, color: 0xe0f2fe});
        g.circle(0, 0, 10).fill(0x0369a1);
    },
    fanBlades: g => {
        g.ellipse(0, -22, 7, 20).fill(0xe0f2fe);
        g.ellipse(0, 22, 7, 20).fill(0xe0f2fe);
        g.circle(0, 0, 6).fill(0x0c4a6e);
    },

    conveyor: g => {
        g.roundRect(-160, -17, 320, 34, 17).fill(0x334155).stroke({width: 3, color: 0x1e293b});
        g.circle(-143, 0, 12).fill(STEEL_LIGHT).stroke({width: 2, color: 0x1e293b});
        g.circle(143, 0, 12).fill(STEEL_LIGHT).stroke({width: 2, color: 0x1e293b});
        g.circle(-143, 0, 3).fill(0x1e293b);
        g.circle(143, 0, 3).fill(0x1e293b);
    },

    spikes: (g, p) => {
        g.roundRect(-p.w / 2, 5, p.w, 10, 3).fill(STEEL_DARK);
        const n = Math.max(2, Math.round(p.w / 22));
        const step = p.w / n;
        for (let i = 0; i < n; i++) {
            const x = -p.w / 2 + i * step;
            g.poly([x, 6, x + step / 2, -15, x + step, 6]).fill(0xcbd5e1).stroke({width: 2, color: STEEL});
        }
    },

    basket: g => {
        for (let x = -60; x <= 60; x += 20) g.moveTo(x, -50).lineTo(x + 8, 44).stroke({width: 2, color: 0xa78bfa, alpha: 0.55});
        for (let y = -30; y <= 30; y += 20) g.moveTo(-64, y).lineTo(64, y + 4).stroke({width: 2, color: 0xa78bfa, alpha: 0.55});
        g.roundRect(-80, 44, 160, 16, 6).fill(0x8b5cf6).stroke({width: 3, color: 0x6d28d9});
        g.roundRect(-80, -60, 16, 120, 6).fill(0x8b5cf6).stroke({width: 3, color: 0x6d28d9});
        g.roundRect(64, -60, 16, 120, 6).fill(0x8b5cf6).stroke({width: 3, color: 0x6d28d9});
    },

    button: g => {
        g.roundRect(-50, 0, 100, 20, 5).fill(STEEL_DARK).stroke({width: 2, color: 0x1e293b});
    },
    buttonCap: (g, p, color = 0xef4444, dark = 0xb91c1c) => {
        g.roundRect(-35, -12, 70, 14, 7).fill(color).stroke({width: 3, color: dark});
        g.roundRect(-28, -10, 30, 4, 2).fill({color: 0xffffff, alpha: 0.5});
    },

    lamp: g => {
        g.roundRect(-25, -15, 50, 70, 8).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
        g.roundRect(-18, -12, 36, 8, 3).fill(STEEL_LIGHT);
        g.roundRect(-14, -30, 28, 18, 4).fill(STEEL_DARK);
    },
    bulb: (g, on) => {
        if (on) g.circle(0, -46, 56).fill({color: 0xfde047, alpha: 0.25});
        g.circle(0, -46, 24).fill(on ? 0xfde047 : 0xe2e8f0).stroke({width: 3, color: on ? 0xf59e0b : STEEL_LIGHT});
        g.moveTo(-8, -38).lineTo(-4, -52).lineTo(0, -40).lineTo(4, -52).lineTo(8, -38)
            .stroke({width: 2, color: on ? 0xb45309 : STEEL});
        g.ellipse(-8, -55, 5, 8).fill({color: 0xffffff, alpha: 0.6});
    },

    star: g => {
        g.poly(starPoints(30, 13)).fill(0xfacc15).stroke({width: 4, color: 0xf59e0b, join: 'round'});
        g.poly(starPoints(14, 6)).fill({color: 0xffffff, alpha: 0.45});
    }
};

const make = (draw, ...args) => {
    const g = new Graphics();
    draw(g, ...args);
    return g;
};

export class PartView extends Container {
    constructor(spec) {
        super();
        this.def = getPart(spec.type);
        this.art = new Container();
        this.addChild(this.art);
        this.fx = [];
        this.applySpec(spec);
    }

    applySpec(rawSpec) {
        const spec = normalizeSpec(rawSpec);
        const paramsChanged = JSON.stringify(spec.params) !== JSON.stringify(this.spec?.params);
        this.spec = spec;
        if (paramsChanged || !this.built) this.#build();
        this.position.set(spec.x, spec.y);
        this.rotation = rad(spec.angle);
        const {w, h} = this.def.size(spec.params);
        const pad = 18;
        this.hitArea = new Rectangle(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2);
    }

    #build() {
        this.built = true;
        this.art.removeChildren().forEach(c => c.destroy());
        const {type, params} = this.spec;
        this.parts = {};
        this.art.rotation = 0;
        this.pressed = false;
        this.lampOn = params.on;
        this.beltOn = undefined;
        switch (type) {
            case 'trampoline':
                this.art.addChild(make(ART.trampoline));
                this.parts.pad = this.art.addChild(make(ART.trampolinePad));
                break;
            case 'seesaw':
                this.art.addChild(make(ART.seesawBase));
                this.parts.plank = this.art.addChild(make(ART.seesawPlank));
                this.parts.plank.rotation = params.tilt * rad(22);
                break;
            case 'fan':
                this.parts.wind = this.art.addChild(new Container());
                this.art.addChild(make(ART.fan));
                this.parts.blades = this.art.addChild(make(ART.fanBlades));
                this.parts.blades.x = 40;
                this.parts.blades.scale.x = 0.5;
                this.#setFanOn(params.on);
                break;
            case 'conveyor':
                this.art.addChild(make(ART.conveyor));
                this.parts.belt = this.art.addChild(new Graphics());
                this.beltOffset = 0;
                this.#drawBelt(params.on);
                break;
            case 'button':
                this.parts.cap = this.art.addChild(make(ART.buttonCap, params));
                this.art.addChild(make(ART.button));
                break;
            case 'lamp':
                this.parts.bulb = this.art.addChild(make(ART.bulb, params.on));
                this.art.addChild(make(ART.lamp));
                break;
            default:
                this.art.addChild(make(ART[type], params));
        }
        if (type === 'basket') this.parts.glow = this.art.addChildAt(new Graphics().roundRect(-76, -56, 152, 112, 16).fill({color: COLORS.green, alpha: 0.35}), 0);
        if (this.parts.glow) this.parts.glow.visible = false;
    }

    #setFanOn(on) {
        this.fanOn = on;
        this.parts.blades.alpha = on ? 1 : 0.6;
    }

    #drawBelt(on) {
        const g = this.parts.belt.clear();
        const dir = this.spec.params.dir;
        const color = on ? 0xfacc15 : 0x94a3b8;
        for (let x = -150 + (this.beltOffset % 40); x < 140; x += 40) {
            if (x < -150) continue;
            const s = dir * 6;
            g.poly([x - s, -12, x + s, -6, x - s, 0]).fill({color, alpha: 0.9});
        }
    }

    /** Back to the spec pose and the initial look (after Stop). */
    resetVisual() {
        killTweensDeep(this);
        this.visible = true;
        this.alpha = 1;
        this.scale.set(1);
        this.#build();
        this.applySpec(this.spec);
    }

    /** Follow the physics instance while the machine runs. */
    sync(inst, dt) {
        const {type} = this.spec;
        if (inst.removed && !inst.def.tags.includes('balloon')) {
            this.visible = false;
            return;
        }
        if (this.def.dynamic && type !== 'seesaw') {
            this.position.set(inst.body.position.x, inst.body.position.y);
            this.rotation = inst.body.angle;
        }
        switch (type) {
            case 'seesaw':
                this.parts.plank.rotation = inst.body.angle;
                break;
            case 'fan':
                if (inst.state.on !== this.fanOn) this.#setFanOn(inst.state.on);
                if (this.fanOn) {
                    this.parts.blades.scale.y = Math.cos(performance.now() / 40);
                    this.#updateWind(dt);
                }
                break;
            case 'conveyor':
                if (inst.state.on) {
                    this.beltOffset += this.spec.params.dir * inst.spec.params.speed * dt / 16;
                    this.#drawBelt(true);
                } else if (this.beltOn !== false) this.#drawBelt(false);
                this.beltOn = inst.state.on;
                break;
            case 'button':
                if (inst.state.pressed && !this.pressed) {
                    this.pressed = true;
                    this.parts.cap.destroy();
                    this.parts.cap = this.art.addChildAt(make(ART.buttonCap, null, COLORS.green, COLORS.greenDark), 0);
                    this.parts.cap.y = 7;
                }
                break;
            case 'lamp':
                if (inst.state.on !== this.lampOn) {
                    this.lampOn = inst.state.on;
                    this.parts.bulb.destroy();
                    this.parts.bulb = this.art.addChildAt(make(ART.bulb, this.lampOn), 0);
                }
                if (this.lampOn) this.parts.bulb.alpha = 0.85 + 0.15 * Math.sin(performance.now() / 120);
                break;
            case 'basket':
                this.parts.glow.visible = inst.state.met || inst.state.hold > 0;
                break;
            case 'star':
                if (!inst.state.collected) this.art.rotation = Math.sin(performance.now() / 300) * 0.15;
                break;
            case 'balloon':
                if (inst.state.popped && this.visible) this.visible = false;
                break;
        }
    }

    bounce() {
        const pad = this.parts.pad;
        if (!pad) return;
        gsap.fromTo(pad, {y: 8}, {y: 0, duration: 0.4, ease: 'elastic.out(1.2, 0.3)'});
    }

    #updateWind(dt) {
        const wind = this.parts.wind;
        const len = this.spec.params.length;
        if (wind.children.length < 10 && Math.random() < 0.3) {
            const line = new Graphics().roundRect(0, -2, 34, 4, 2).fill({color: 0xffffff, alpha: 0.9});
            line.x = 40;
            line.y = (Math.random() - 0.5) * 110;
            wind.addChild(line);
        }
        for (const line of [...wind.children]) {
            line.x += dt * 0.9;
            line.alpha = 0.7 * (1 - line.x / len);
            if (line.x > len) line.destroy();
        }
    }
}

/** A small preview of a part type, scaled to fit a box (inventory, palette). */
export const partIcon = (type, params, box = 80) => {
    const view = new PartView({id: 'icon', type, x: 0, y: 0, angle: 0, params});
    const {w, h} = view.def.size(view.spec.params);
    const extra = type === 'fan' ? 1.2 : 1;
    view.scale.set(Math.min(1, box / (w * extra), box / h));
    view.eventMode = 'none';
    view.hitArea = null;
    return view;
};

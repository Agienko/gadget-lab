import {Container} from "pixi.js";
import {make, STEEL_DARK} from "../shared/draw.js";
import {PULLEY_R, toothCount} from "../../sim/drive.js";
import {TOOTH} from "./gear.js";

const LOOKS = {
    small: {fill: 0xfbbf24, dark: 0xb45309, light: 0xfde68a},
    big: {fill: 0x94a3b8, dark: 0x475569, light: 0xe2e8f0}
};

/** An axle end: where a belt can go on. */
export const drawAxle = (g, x, y, r = 7) => {
    g.circle(x, y, r).fill(0xe2e8f0).stroke({width: 2.5, color: STEEL_DARK});
    g.moveTo(x - r * 0.55, y).lineTo(x + r * 0.55, y).moveTo(x, y - r * 0.55).lineTo(x, y + r * 0.55)
        .stroke({width: 2, color: STEEL_DARK});
};

/** A belt pulley (every turning axle has one): a grooved wheel with the axle in the middle. */
export const drawPulley = (g, x = 0, y = 0) => {
    g.circle(x, y, PULLEY_R).fill(0x52525b).stroke({width: 2, color: 0x27272a});
    g.circle(x, y, PULLEY_R - 4).fill(0xa1a1aa).stroke({width: 1.5, color: 0x3f3f46});
    g.moveTo(x - PULLEY_R + 5, y).lineTo(x + PULLEY_R - 5, y).stroke({width: 3, color: 0x3f3f46});
    drawAxle(g, x, y, 5);
};

/** Outline of a gear: teeth centred at angles i·2π/n. */
const gearOutline = r => {
    const n = toothCount(r);
    const step = Math.PI * 2 / n;
    const pts = [];
    for (let i = 0; i < n; i++) {
        const c = i * step;
        for (const [a, rr] of [[c - step * 0.32, r - TOOTH], [c - step * 0.18, r + TOOTH], [c + step * 0.18, r + TOOTH], [c + step * 0.32, r - TOOTH]]) {
            pts.push(Math.cos(a) * rr, Math.sin(a) * rr);
        }
    }
    return pts;
};

export const drawGear = (g, r) => {
    const look = r >= 60 ? LOOKS.big : LOOKS.small;
    g.poly(gearOutline(r)).fill(look.fill).stroke({width: 3, color: look.dark, join: 'round'});
    g.circle(0, 0, r - TOOTH - 6).stroke({width: 3, color: look.dark, alpha: 0.5});
    // Holes between the spokes (so it is easy to see it turn).
    const holes = r >= 60 ? 5 : 3;
    for (let i = 0; i < holes; i++) {
        const a = i * Math.PI * 2 / holes;
        g.circle(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * (r >= 60 ? 0.17 : 0.2)).fill({color: look.dark, alpha: 0.55});
    }
    g.circle(-r * 0.3, -r * 0.42, r * 0.12).fill({color: look.light, alpha: 0.6});
    // The belt pulley on the gear's axle.
    g.circle(0, 0, PULLEY_R + 4).fill(look.light).stroke({width: 3, color: look.dark});
    drawPulley(g);
};

export default {
    type: 'gear',
    build: (view, params) => {
        view.parts.wheel = view.art.addChild(new Container());
        view.parts.wheel.addChild(make(drawGear, params.r));
    },
    sync: (view, inst) => {
        const wheel = view.parts.wheel;
        wheel.rotation = inst.state.turn;
        // A jammed gear trembles and turns reddish.
        wheel.tint = inst.state.jammed ? 0xff8a8a : 0xffffff;
        wheel.x = inst.state.jammed ? Math.sin(performance.now() / 25) * 2 : 0;
    }
};

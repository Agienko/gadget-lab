import {Container, Graphics} from "pixi.js";
import {make} from "../shared/draw.js";
import {CANDLE_H, CANDLE_W, FLAME_Y, WAX_TOP} from "./candle.js";

const drawCandle = g => {
    g.roundRect(-CANDLE_W / 2 - 5, 42, CANDLE_W + 10, 8, 3).fill(0x94a3b8).stroke({width: 2, color: 0x475569});
    g.roundRect(-CANDLE_W / 2, WAX_TOP, CANDLE_W, CANDLE_H - 8, 5).fill(0xfef3c7).stroke({width: 3, color: 0xd6a756});
    // A drop of wax running down and a soft highlight.
    g.roundRect(-CANDLE_W / 2 + 3, WAX_TOP, 7, 22, 3).fill(0xfde68a);
    g.roundRect(CANDLE_W / 2 - 9, WAX_TOP + 6, 4, CANDLE_H - 24, 2).fill({color: 0xffffff, alpha: 0.6});
    g.moveTo(0, WAX_TOP).lineTo(0, WAX_TOP - 9).stroke({width: 3, color: 0x292524, cap: 'round'});
};

/** A flame: an orange teardrop with a yellow core. */
export const drawFlame = (g, s = 1) => {
    g.circle(0, 0, 30 * s).fill({color: 0xfde047, alpha: 0.18});
    g.moveTo(0, -24 * s).bezierCurveTo(12 * s, -6 * s, 11 * s, 10 * s, 0, 12 * s)
        .bezierCurveTo(-11 * s, 10 * s, -12 * s, -6 * s, 0, -24 * s).fill(0xf97316);
    g.moveTo(0, -12 * s).bezierCurveTo(6 * s, -2 * s, 6 * s, 8 * s, 0, 9 * s)
        .bezierCurveTo(-6 * s, 8 * s, -6 * s, -2 * s, 0, -12 * s).fill(0xfde047);
};

export default {
    type: 'candle',
    build: (view, params) => {
        view.art.addChild(make(drawCandle));
        view.parts.flame = view.art.addChild(new Container());
        view.parts.flame.addChild(make(drawFlame));
        view.parts.flame.position.set(0, FLAME_Y + 4);
        view.parts.flame.visible = params.lit;
        view.parts.smoke = view.art.addChild(new Graphics());
    },
    sync: (view, inst) => {
        const flame = view.parts.flame;
        flame.visible = inst.state.lit;
        if (!flame.visible) return;
        const t = performance.now() / 90;
        flame.scale.set(1 + Math.sin(t) * 0.06, 1 + Math.sin(t * 1.7) * 0.1);
        flame.rotation = Math.sin(t * 0.8) * 0.06;
    }
};

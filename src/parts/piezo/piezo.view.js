import {Graphics} from "pixi.js";
import {CURRENT, drawBolt, make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {POST_TOP, POST_W, POST_X, SPARK_Y} from "./piezo.js";

const drawBody = (g, side) => {
    const px = side * POST_X;
    // Two electrodes on top of the post, bent towards each other with a gap for the spark.
    g.moveTo(px - 6, POST_TOP).lineTo(px - 6, SPARK_Y + 4).lineTo(px - 3, SPARK_Y).stroke({width: 3, color: STEEL_DARK, cap: 'round', join: 'round'});
    g.moveTo(px + 6, POST_TOP).lineTo(px + 6, SPARK_Y + 4).lineTo(px + 3, SPARK_Y).stroke({width: 3, color: STEEL_DARK, cap: 'round', join: 'round'});
    g.circle(px - 3, SPARK_Y, 2.5).fill(STEEL_LIGHT);
    g.circle(px + 3, SPARK_Y, 2.5).fill(STEEL_LIGHT);
    g.roundRect(px - POST_W / 2, POST_TOP, POST_W, 20 - POST_TOP, 4).fill(STEEL).stroke({width: 2, color: 0x1e293b});
    drawBolt(g, px, -2, 0.7);
    g.roundRect(-50, 0, 100, 20, 5).fill(STEEL_DARK).stroke({width: 2, color: 0x1e293b});
};

const drawCap = (g, pressed) => {
    g.roundRect(-35, -12, 70, 14, 7).fill(pressed ? 0xfacc15 : 0xf59e0b).stroke({width: 3, color: 0xb45309});
    g.roundRect(-28, -10, 30, 4, 2).fill({color: 0xffffff, alpha: 0.5});
    drawBolt(g, 12, -5, 0.45, 0xffffff);
};

/** A crackling spark between the electrodes: random zigzags, a glow and a few sparkles. */
const drawSpark = (g, px) => {
    g.clear();
    g.circle(px, SPARK_Y, 16).fill({color: CURRENT, alpha: 0.4});
    for (let k = 0; k < 3; k++) {
        g.moveTo(px - 3, SPARK_Y);
        for (let i = 1; i <= 3; i++) g.lineTo(px - 3 + i * 2, SPARK_Y + (Math.random() - 0.5) * 12);
        g.stroke({width: 2, color: k ? 0xffffff : CURRENT, cap: 'round'});
    }
    for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 12;
        g.circle(px + Math.cos(a) * r, SPARK_Y + Math.sin(a) * r, 1.6).fill(0xfef08a);
    }
};

export default {
    type: 'piezo',
    build: (view, params) => {
        view.parts.cap = view.art.addChild(make(drawCap, false));
        view.art.addChild(make(drawBody, params.side));
        view.parts.spark = view.art.addChild(new Graphics());
        view.look.held = false;
    },
    sync: (view, inst) => {
        // The cap sinks while something presses it.
        const held = inst.state.held > 0;
        if (held !== view.look.held) {
            view.look.held = held;
            view.parts.cap.destroy();
            view.parts.cap = view.art.addChildAt(make(drawCap, held), 0);
            view.parts.cap.y = held ? 6 : 0;
        }
        const spark = view.parts.spark;
        spark.visible = inst.state.spark > 0;
        if (spark.visible) drawSpark(spark, inst.spec.params.side * POST_X);
    }
};

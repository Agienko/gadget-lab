import {Container, Graphics} from "pixi.js";
import {CURRENT, drawBolt, drawPad, make} from "../shared/draw.js";
import {drawPulley} from "../gear/gear.view.js";
import {AXLE_Y, GEN_H, GEN_PAD_X, GEN_PAD_Y, GEN_W, GEN_Y} from "./generator.js";

const drawHousing = g => {
    const top = GEN_Y - GEN_H / 2;
    g.rect(-6, AXLE_Y, 12, top - AXLE_Y + 4).fill(0x475569);
    g.roundRect(-GEN_W / 2, top, GEN_W, GEN_H, 10).fill(0x16a34a).stroke({width: 3, color: 0x14532d});
    g.roundRect(-GEN_W / 2 + 6, top + 4, GEN_W - 12, 5, 2).fill({color: 0xffffff, alpha: 0.3});
    // Window onto the coil.
    g.circle(-14, GEN_Y + 2, 17).fill(0x0f172a).stroke({width: 2, color: 0x14532d});
    for (let i = -2; i <= 2; i++) g.moveTo(-28, GEN_Y + 2 + i * 5).lineTo(0, GEN_Y + 2 + i * 5).stroke({width: 2, color: 0xd97706, alpha: 0.8});
    drawBolt(g, 24, GEN_Y + 2, 1.1);
    // + and − marks next to the contacts.
    g.rect(GEN_PAD_X - 20, GEN_PAD_Y - 14, 10, 3).fill(0xffffff);
    g.rect(GEN_PAD_X - 16.5, GEN_PAD_Y - 17.5, 3, 10).fill(0xffffff);
    g.rect(-GEN_PAD_X + 10, GEN_PAD_Y - 14, 10, 3).fill(0xffffff);
    drawPad(g, -GEN_PAD_X, GEN_PAD_Y);
    drawPad(g, GEN_PAD_X, GEN_PAD_Y);
};

export default {
    type: 'generator',
    build: view => {
        view.art.addChild(make(drawHousing));
        view.parts.wheel = view.art.addChild(make(g => drawPulley(g)));
        view.parts.wheel.y = AXLE_Y;
        view.parts.spark = view.art.addChild(new Container());
        view.parts.spark.addChild(new Graphics().circle(-14, GEN_Y + 2, 20).stroke({width: 4, color: CURRENT}));
        view.parts.spark.visible = false;
    },
    sync: (view, inst) => {
        view.parts.wheel.rotation = inst.state.turn;
        const spark = view.parts.spark;
        spark.visible = inst.state.omega !== 0 && !inst.state.jammed;
        if (spark.visible) spark.alpha = 0.5 + 0.5 * Math.sin(performance.now() / 60);
    }
};

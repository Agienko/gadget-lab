import {Container, Graphics} from "pixi.js";
import {drawPad, make, STEEL_LIGHT} from "../shared/draw.js";
import {MAGNET_H, MAGNET_PAD_X, MAGNET_W} from "./magnet.js";

const drawBody = g => {
    const w = MAGNET_W, h = MAGNET_H;
    // Copper coil on a red core with silver poles at the bottom.
    g.roundRect(-w / 2, -h / 2, w, h, 8).fill(0xdc2626).stroke({width: 3, color: 0x7f1d1d});
    for (let x = -w / 2 + 12; x <= w / 2 - 12; x += 8) g.roundRect(x - 2.5, -h / 2 + 6, 5, h - 22, 2).fill(0xd97706);
    g.roundRect(-w / 2 + 3, h / 2 - 14, w - 6, 11, 4).fill(STEEL_LIGHT).stroke({width: 2, color: 0x475569});
    g.roundRect(-w / 2 + 6, -h / 2 + 3, w - 12, 3, 2).fill({color: 0xffffff, alpha: 0.35});
    drawPad(g, -MAGNET_PAD_X, -h / 2);
    drawPad(g, MAGNET_PAD_X, -h / 2);
};

export default {
    type: 'magnet',
    build: view => {
        view.parts.field = view.art.addChild(new Container());
        view.art.addChild(make(drawBody));
        for (let i = 0; i < 3; i++) {
            const arc = view.parts.field.addChild(new Graphics()
                .arc(0, MAGNET_H / 2, 40, 0.15 * Math.PI, 0.85 * Math.PI).stroke({width: 4, color: 0x60a5fa}));
            arc.look = i / 3;
        }
        view.parts.field.visible = false;
    },
    // With current: blue field arcs spreading down from the face.
    sync: (view, inst) => {
        const field = view.parts.field;
        field.visible = inst.state.powered;
        if (!field.visible) return;
        const t0 = performance.now() / 900;
        for (const arc of field.children) {
            const t = (t0 + arc.look) % 1;
            arc.scale.set(0.6 + t * 2.4);
            arc.pivot.y = MAGNET_H / 2;
            arc.y = MAGNET_H / 2;
            arc.alpha = 1 - t;
        }
    }
};

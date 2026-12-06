import {Container, Graphics} from "pixi.js";
import {COPPER, COPPER_DARK, CURRENT, make} from "../shared/draw.js";
import {WIRE_H} from "./wire.js";

const END = 12;

const draw = (g, len) => {
    g.roundRect(-len / 2, -WIRE_H / 2, len, WIRE_H, WIRE_H / 2).fill(0xdc2626).stroke({width: 2, color: 0x7f1d1d});
    g.roundRect(-len / 2 + 6, -WIRE_H / 2 + 2, len - 12, 2, 1).fill({color: 0xffffff, alpha: 0.35});
    for (const x of [-len / 2, len / 2 - END]) {
        g.roundRect(x, -WIRE_H / 2 + 1, END, WIRE_H - 2, 3).fill(COPPER).stroke({width: 1.5, color: COPPER_DARK});
    }
};

export default {
    type: 'wire',
    build: (view, params) => {
        view.art.addChild(make(draw, params.len));
        view.parts.glow = view.art.addChild(new Graphics()
            .roundRect(-params.len / 2, -WIRE_H / 2 - 3, params.len, WIRE_H + 6, WIRE_H).fill({color: CURRENT, alpha: 0.5}));
        view.parts.glow.visible = false;
        view.parts.sparks = view.art.addChild(new Container());
    },
    // With current: a yellow glow and sparks running along the wire.
    sync: (view, inst, dt) => {
        const {glow, sparks} = view.parts;
        const len = view.spec.params.len;
        glow.visible = inst.state.powered;
        if (!inst.state.powered) {
            sparks.removeChildren().forEach(c => c.destroy());
            return;
        }
        glow.alpha = 0.6 + 0.4 * Math.sin(performance.now() / 90);
        const want = Math.max(1, Math.round(len / 90));
        while (sparks.children.length < want) {
            const s = sparks.addChild(new Graphics().circle(0, 0, 4).fill(0xffffff));
            s.x = -len / 2 + Math.random() * len;
        }
        for (const s of sparks.children) {
            s.x += dt * 0.35;
            if (s.x > len / 2) s.x -= len;
        }
    }
};

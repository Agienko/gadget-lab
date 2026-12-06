import {Container} from "pixi.js";
import {make} from "../shared/draw.js";
import {drawFlame} from "../candle/candle.view.js";
import {ROCKET_H, ROCKET_W, TAIL_X} from "./rocket.js";

const drawRocket = (g, frozen) => {
    const w = ROCKET_W, h = ROCKET_H;
    // Launch clamp (only while it waits on the pad).
    if (frozen) g.roundRect(-14, h / 2 - 2, 28, 9, 3).fill(0x64748b).stroke({width: 2, color: 0x334155});
    // Fins at the tail.
    g.poly([TAIL_X + 4, -h / 2, TAIL_X - 8, -h / 2 - 9, TAIL_X + 20, -h / 2]).fill(0xdc2626).stroke({width: 2, color: 0x7f1d1d, join: 'round'});
    g.poly([TAIL_X + 4, h / 2, TAIL_X - 8, h / 2 + 9, TAIL_X + 20, h / 2]).fill(0xdc2626).stroke({width: 2, color: 0x7f1d1d, join: 'round'});
    // Body and red nose cone.
    g.roundRect(-w / 2, -h / 2, w - 22, h, 6).fill(0xf1f5f9).stroke({width: 3, color: 0x475569});
    g.poly([w / 2 - 24, -h / 2, w / 2 - 6, -h / 2 + 6, w / 2 + 4, 0, w / 2 - 6, h / 2 - 6, w / 2 - 24, h / 2])
        .fill(0xdc2626).stroke({width: 3, color: 0x7f1d1d, join: 'round'});
    g.circle(8, 0, 7).fill(0x7dd3fc).stroke({width: 2.5, color: 0x475569});
    g.roundRect(-w / 2 + 6, -h / 2 + 4, w - 36, 4, 2).fill({color: 0xffffff, alpha: 0.8});
    // Nozzle and fuse.
    g.roundRect(TAIL_X - 6, -8, 8, 16, 2).fill(0x334155);
    g.moveTo(TAIL_X - 6, 0).bezierCurveTo(TAIL_X - 14, -6, TAIL_X - 16, 6, TAIL_X - 22, 2).stroke({width: 2, color: 0x78350f});
};

export default {
    type: 'rocket',
    build: view => {
        view.parts.body = view.art.addChild(make(drawRocket, true));
        view.parts.jet = view.art.addChildAt(new Container(), 0);
        const flame = view.parts.jet.addChild(make(drawFlame, 1.1));
        flame.rotation = -Math.PI / 2;
        view.parts.jet.position.set(TAIL_X - 16, 0);
        view.parts.jet.visible = false;
        view.look.frozen = true;
    },
    sync: (view, inst) => {
        const {frozen, burning} = inst.state;
        if (frozen !== view.look.frozen) {
            view.look.frozen = frozen;
            view.parts.body.destroy();
            view.parts.body = view.art.addChild(make(drawRocket, frozen));
        }
        const jet = view.parts.jet;
        jet.visible = burning;
        if (burning) jet.scale.set(1 + Math.random() * 0.35, 0.85 + Math.random() * 0.25);
    }
};

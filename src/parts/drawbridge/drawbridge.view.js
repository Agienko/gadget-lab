import {Container} from "pixi.js";
import {drawPlank, make, STEEL, STEEL_DARK} from "../shared/draw.js";
import {drawPulley} from "../gear/gear.view.js";
import {BRIDGE_H, hingeOf, RAISED} from "./drawbridge.js";

const drawPost = (g, h) => {
    g.roundRect(h.x - 16, h.y + 10, 32, 34, 6).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
};

export default {
    type: 'drawbridge',
    build: (view, params) => {
        const h = hingeOf(params);
        view.art.addChild(make(drawPost, h));
        // The plank turns round the hinge: drawn from the hinge outwards.
        const arm = view.parts.arm = view.art.addChild(new Container());
        arm.position.set(h.x, h.y);
        const plank = arm.addChild(make(drawPlank, params.len, BRIDGE_H, 0x9a6b3c, 0x6b4423, 0xc4955f));
        plank.x = params.dir * params.len / 2;
        arm.rotation = -params.dir * RAISED;
        view.parts.pulley = view.art.addChild(make(drawPulley, h.x, h.y));
        view.parts.pulley.pivot.set(h.x, h.y);
        view.parts.pulley.position.set(h.x, h.y);
    },
    sync: (view, inst) => {
        view.parts.arm.rotation = -view.spec.params.dir * inst.state.lift;
        view.parts.pulley.rotation = inst.state.turn;
    }
};

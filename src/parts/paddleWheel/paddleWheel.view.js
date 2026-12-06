import {Container} from "pixi.js";
import {drawPlank, make, WOOD_DARK} from "../shared/draw.js";
import {drawPulley} from "../gear/gear.view.js";
import {PADDLE_R, PADDLE_W} from "./paddleWheel.js";

const drawWheel = g => {
    for (const a of [0, Math.PI / 2]) {
        const arm = make(drawPlank, PADDLE_R * 2, PADDLE_W);
        arm.rotation = a;
        g.addChild(arm);
    }
    g.addChild(make(h => {
        h.circle(0, 0, 20).fill(0xfbbf24).stroke({width: 3, color: WOOD_DARK});
        drawPulley(h);
    }));
};

export default {
    type: 'paddleWheel',
    build: view => {
        view.parts.wheel = view.art.addChild(new Container());
        drawWheel(view.parts.wheel);
    },
    sync: (view, inst) => {
        view.parts.wheel.rotation = inst.state.turn;
    }
};

import {Graphics} from "pixi.js";
import {make, STEEL_LIGHT} from "../shared/draw.js";
import {ROLLER_X} from "./conveyor.js";
import {drawPulley} from "../gear/gear.view.js";

const drawBody = (g, driven) => {
    g.roundRect(-160, -17, 320, 34, 17).fill(driven ? 0x3f3f46 : 0x334155).stroke({width: 3, color: 0x1e293b});
    for (const x of [-ROLLER_X, ROLLER_X]) {
        // A driven conveyor has no motor: its rollers carry pulleys for a belt.
        if (driven) drawPulley(g, x, 0);
        else {
            g.circle(x, 0, 12).fill(STEEL_LIGHT).stroke({width: 2, color: 0x1e293b});
            g.circle(x, 0, 3).fill(0x1e293b);
        }
    }
};

/** Arrows on the belt; yellow and moving when on, grey when off. */
const drawBelt = (view, on, dir = view.spec.params.dir) => {
    const g = view.parts.belt.clear();
    const color = on ? 0xfacc15 : 0x94a3b8;
    for (let x = -150 + (view.look.offset % 40); x < 140; x += 40) {
        if (x < -150) continue;
        const s = dir * 6;
        g.poly([x - s, -12, x + s, -6, x - s, 0]).fill({color, alpha: 0.9});
    }
};

export default {
    type: 'conveyor',
    build: (view, params) => {
        view.art.addChild(make(drawBody, params.driven));
        view.parts.belt = view.art.addChild(new Graphics());
        view.look.offset = 0;
        drawBelt(view, params.on && !params.driven);
    },
    sync: (view, inst, dt) => {
        if (inst.state.on) {
            view.look.offset += inst.state.dir * inst.state.speed * dt / 16;
            drawBelt(view, true, inst.state.dir);
        } else if (view.look.on !== false) drawBelt(view, false, inst.state.dir);
        view.look.on = inst.state.on;
    }
};

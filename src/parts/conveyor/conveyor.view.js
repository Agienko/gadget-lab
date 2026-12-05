import {Graphics} from "pixi.js";
import {make, STEEL_LIGHT} from "../shared/draw.js";

const drawBody = g => {
    g.roundRect(-160, -17, 320, 34, 17).fill(0x334155).stroke({width: 3, color: 0x1e293b});
    g.circle(-143, 0, 12).fill(STEEL_LIGHT).stroke({width: 2, color: 0x1e293b});
    g.circle(143, 0, 12).fill(STEEL_LIGHT).stroke({width: 2, color: 0x1e293b});
    g.circle(-143, 0, 3).fill(0x1e293b);
    g.circle(143, 0, 3).fill(0x1e293b);
};

/** Arrows on the belt; yellow and moving when on, grey when off. */
const drawBelt = (view, on) => {
    const g = view.parts.belt.clear();
    const dir = view.spec.params.dir;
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
        view.art.addChild(make(drawBody));
        view.parts.belt = view.art.addChild(new Graphics());
        view.look.offset = 0;
        drawBelt(view, params.on);
    },
    sync: (view, inst, dt) => {
        if (inst.state.on) {
            view.look.offset += view.spec.params.dir * inst.spec.params.speed * dt / 16;
            drawBelt(view, true);
        } else if (view.look.on !== false) drawBelt(view, false);
        view.look.on = inst.state.on;
    }
};

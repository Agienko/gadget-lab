import {Container} from "pixi.js";
import {make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {TOOTH_PITCH} from "../../sim/drive.js";
import {END, RACK_H, ROOT_Y, TIP_Y} from "./rack.js";

const S = TOOTH_PITCH * 2 * Math.PI;

const drawRack = (g, len) => {
    const half = len / 2, bottom = RACK_H / 2;
    // Teeth at x = m·S, the same shape as a gear's.
    const pts = [-half, bottom, -half, ROOT_Y];
    for (let m = Math.ceil((-half + END) / S); m * S <= half - END; m++) {
        const x = m * S;
        pts.push(x - S * 0.32, ROOT_Y, x - S * 0.18, TIP_Y, x + S * 0.18, TIP_Y, x + S * 0.32, ROOT_Y);
    }
    pts.push(half, ROOT_Y, half, bottom);
    g.poly(pts).fill(STEEL).stroke({width: 3, color: STEEL_DARK, join: 'round'});
    g.roundRect(-half + 6, ROOT_Y + 5, len - 12, 4, 2).fill({color: STEEL_LIGHT, alpha: 0.8});
    // Rivets and the end plates that push.
    for (let x = -half + 40; x < half - 30; x += 80) g.circle(x, 8, 3.5).fill(STEEL_DARK);
    for (const x of [-half, half - 10]) g.roundRect(x, ROOT_Y - 2, 10, bottom - ROOT_Y + 2, 3).fill(0xf59e0b).stroke({width: 2, color: 0xb45309});
};

export default {
    type: 'rack',
    build: (view, params) => {
        view.parts.bar = view.art.addChild(new Container());
        view.parts.bar.addChild(make(drawRack, params.len));
    },
    sync: (view, inst) => {
        view.parts.bar.x = inst.state.d;
    }
};

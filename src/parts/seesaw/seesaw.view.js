import {drawPlank, make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {SEESAW_LIMIT} from "./seesaw.js";

const drawBase = g => {
    g.poly([0, 12, 43, 87, -43, 87]).fill(STEEL_LIGHT).stroke({width: 3, color: STEEL});
};

const drawSeesawPlank = g => {
    drawPlank(g, 380, 20, 0xf97316, 0xc2410c, 0xfdba74);
    g.circle(0, 0, 8).fill(STEEL_DARK).stroke({width: 2, color: 0x1e293b});
};

export default {
    type: 'seesaw',
    // The base stays put; only the plank turns with the body.
    followBody: false,
    build: (view, params) => {
        view.art.addChild(make(drawBase));
        view.parts.plank = view.art.addChild(make(drawSeesawPlank));
        view.parts.plank.rotation = params.tilt * SEESAW_LIMIT;
    },
    sync: (view, inst) => {
        view.parts.plank.rotation = inst.body.angle;
    }
};

import {Graphics} from "pixi.js";
import {make, STEEL, STEEL_DARK, STEEL_LIGHT, WOOD, WOOD_DARK} from "../shared/draw.js";
import {drawPulley} from "../gear/gear.view.js";
import {BEAM_H, GATE_W} from "./gate.js";

const drawDoor = (g, h) => {
    g.roundRect(-GATE_W / 2, -h / 2, GATE_W, h, 4).fill(WOOD).stroke({width: 3, color: WOOD_DARK});
    for (let y = -h / 2 + 24; y < h / 2 - 10; y += 34) g.moveTo(-GATE_W / 2 + 4, y).lineTo(GATE_W / 2 - 4, y).stroke({width: 3, color: WOOD_DARK, alpha: 0.6});
    g.roundRect(-4, -h / 2, 8, h, 3).fill({color: STEEL_DARK, alpha: 0.35});
};

const drawBeam = (g, h) => {
    const y = -h / 2 - BEAM_H / 2;
    g.roundRect(-35, y - BEAM_H / 2, 70, BEAM_H, 6).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
    g.roundRect(-29, y - BEAM_H / 2 + 3, 58, 3, 1).fill({color: STEEL_LIGHT, alpha: 0.8});
};

export default {
    type: 'gate',
    build: (view, params) => {
        // The cord from the pulley to the door, the door, then the beam in front.
        view.parts.cord = view.art.addChild(new Graphics());
        view.parts.door = view.art.addChild(make(drawDoor, params.h));
        view.art.addChild(make(drawBeam, params.h));
        view.parts.pulley = view.art.addChild(make(drawPulley));
        view.parts.pulley.y = -params.h / 2 - BEAM_H / 2;
    },
    sync: (view, inst) => {
        view.parts.door.y = -inst.state.open;
        view.parts.pulley.rotation = inst.state.turn;
    }
};

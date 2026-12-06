import {Container, Graphics} from "pixi.js";
import {make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {drawPulley} from "../gear/gear.view.js";
import {BRIDLE, DRUM_R, PAN_FLOOR_H, PAN_LIP_H, PAN_W, winchLocal} from "./winch.js";

const ROPE = 0xc08a4a, ROPE_DARK = 0x7c4a1e;

const drawBracket = (g, drum) => {
    g.roundRect(drum.x - 40, drum.y - DRUM_R - 13, 80, 14, 5).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
    g.poly([drum.x - 26, drum.y - DRUM_R - 2, drum.x + 26, drum.y - DRUM_R - 2, drum.x + 8, drum.y, drum.x - 8, drum.y]).fill(STEEL_DARK);
};

const drawDrum = g => {
    g.circle(0, 0, DRUM_R).fill(0xb45309).stroke({width: 3, color: 0x78350f});
    // Rope wound round the drum.
    for (let r = DRUM_R - 3; r > 15; r -= 3) g.circle(0, 0, r).stroke({width: 2, color: ROPE, alpha: 0.9});
    drawPulley(g);
};

const drawPan = g => {
    g.moveTo(-PAN_W / 2 + 5, -PAN_LIP_H).lineTo(0, -BRIDLE).lineTo(PAN_W / 2 - 5, -PAN_LIP_H).stroke({width: 3, color: STEEL_DARK});
    g.roundRect(-PAN_W / 2, -PAN_FLOOR_H / 2, PAN_W, PAN_FLOOR_H, 4).fill(0x0ea5e9).stroke({width: 3, color: 0x0369a1});
    g.roundRect(-PAN_W / 2, -PAN_LIP_H, 10, PAN_LIP_H, 4).fill(0x0ea5e9).stroke({width: 3, color: 0x0369a1});
    g.roundRect(PAN_W / 2 - 10, -PAN_LIP_H, 10, PAN_LIP_H, 4).fill(0x0ea5e9).stroke({width: 3, color: 0x0369a1});
    g.circle(0, -BRIDLE, 5).fill(STEEL_DARK);
    g.roundRect(-PAN_W / 2 + 14, -PAN_FLOOR_H / 2 + 3, PAN_W - 28, 3, 1).fill({color: STEEL_LIGHT, alpha: 0.7});
};

const drawRope = (g, from, to) => {
    g.clear().moveTo(from.x, from.y).lineTo(to.x, to.y).stroke({width: 7, color: ROPE_DARK, cap: 'round'});
    g.moveTo(from.x, from.y).lineTo(to.x, to.y).stroke({width: 3, color: ROPE, cap: 'round'});
};

export default {
    type: 'winch',
    // Only the pan moves; the view stays where it was placed.
    followBody: false,
    build: (view, params) => {
        const lay = winchLocal(params);
        view.look.lay = lay;
        view.parts.rope = view.art.addChild(new Graphics());
        view.art.addChild(make(drawBracket, lay.drum));
        view.parts.drum = view.art.addChild(new Container());
        view.parts.drum.addChild(make(drawDrum));
        view.parts.drum.position.set(lay.drum.x, lay.drum.y);
        view.parts.pan = view.art.addChild(make(drawPan));
        view.parts.pan.position.set(lay.pan.x, lay.pan.y);
        drawRope(view.parts.rope, {x: lay.drum.x, y: lay.drum.y + DRUM_R}, {x: lay.pan.x, y: lay.pan.y - BRIDLE});
    },
    sync: (view, inst) => {
        const {pan, top, floorOff} = inst.state;
        const p = view.parts.pan;
        p.position.set(pan.position.x - Math.sin(pan.angle) * floorOff - view.x, pan.position.y + Math.cos(pan.angle) * floorOff - view.y);
        p.rotation = pan.angle;
        view.parts.drum.rotation = inst.state.turn;
        const tie = {x: p.x + Math.sin(pan.angle) * BRIDLE, y: p.y - Math.cos(pan.angle) * BRIDLE};
        drawRope(view.parts.rope, {x: top.x - view.x, y: top.y - view.y}, tie);
    }
};

import {BULB_PAD_X, BULB_PAD_Y} from "./bulb.js";
import {CURRENT, drawPad, make, starPoints, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";

const drawBase = g => {
    g.rect(-BULB_PAD_X, BULB_PAD_Y - 2, BULB_PAD_X * 2, 4).fill(0x475569);
    drawPad(g, -BULB_PAD_X, BULB_PAD_Y);
    drawPad(g, BULB_PAD_X, BULB_PAD_Y);
    g.roundRect(-17, 9, 34, 34, 4).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
    for (let y = 16; y < 40; y += 8) g.moveTo(-15, y).lineTo(15, y + 3).stroke({width: 3, color: STEEL_LIGHT});
};

const drawGlass = (g, on) => {
    if (on) g.circle(0, -17, 60).fill({color: CURRENT, alpha: 0.25});
    g.circle(0, -17, 26).fill(on ? CURRENT : 0xf1f5f9).stroke({width: 3, color: on ? 0xf59e0b : STEEL_LIGHT});
    g.moveTo(-6, 9).lineTo(-6, -10).lineTo(-2, -18).lineTo(2, -10).lineTo(6, -18).lineTo(6, 9)
        .stroke({width: 2, color: on ? 0xb45309 : STEEL, join: 'round'});
    g.ellipse(-10, -26, 5, 9).fill({color: 0xffffff, alpha: 0.7});
};

const setOn = (view, on) => {
    view.look.on = on;
    view.parts.glass?.destroy();
    view.parts.glass = view.art.addChildAt(make(drawGlass, on), 0);
};

export default {
    type: 'bulb',
    build: (view, params) => {
        view.art.addChild(make(drawBase));
        setOn(view, false);
        // A goal bulb wears a small star so the player knows what to light.
        if (params.goal) {
            const mark = view.art.addChild(make(g => g.poly(starPoints(13, 6)).fill(0xfacc15).stroke({width: 2, color: 0xb45309})));
            mark.position.set(24, -40);
        }
    },
    sync: (view, inst) => {
        if (inst.state.powered !== view.look.on) setOn(view, inst.state.powered);
        if (view.look.on) view.parts.glass.alpha = 0.85 + 0.15 * Math.sin(performance.now() / 100);
    }
};

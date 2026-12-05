import {make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";

const drawFrame = g => {
    g.poly([-62, 18, -50, 6, -38, 6, -44, 18]).fill(STEEL_DARK);
    g.poly([62, 18, 50, 6, 38, 6, 44, 18]).fill(STEEL_DARK);
    g.roundRect(-70, 4, 140, 10, 5).fill(STEEL);
    for (let x = -50; x <= 50; x += 25) {
        g.moveTo(x, 4).lineTo(x - 6, 0).lineTo(x + 6, -4).lineTo(x, -8).stroke({width: 3, color: STEEL_LIGHT});
    }
};

const drawPad = g => {
    g.roundRect(-70, -18, 140, 12, 6).fill(0x3b82f6).stroke({width: 3, color: 0x1d4ed8});
    g.roundRect(-62, -16, 124, 3, 2).fill({color: 0xffffff, alpha: 0.5});
};

export default {
    type: 'trampoline',
    build: view => {
        view.art.addChild(make(drawFrame));
        // PartView.bounce() animates parts.pad.
        view.parts.pad = view.art.addChild(make(drawPad));
    }
};

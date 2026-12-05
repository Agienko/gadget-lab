import {make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";

const drawStand = g => {
    g.roundRect(-25, -15, 50, 70, 8).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
    g.roundRect(-18, -12, 36, 8, 3).fill(STEEL_LIGHT);
    g.roundRect(-14, -30, 28, 18, 4).fill(STEEL_DARK);
};

const drawBulb = (g, on) => {
    if (on) g.circle(0, -46, 56).fill({color: 0xfde047, alpha: 0.25});
    g.circle(0, -46, 24).fill(on ? 0xfde047 : 0xe2e8f0).stroke({width: 3, color: on ? 0xf59e0b : STEEL_LIGHT});
    g.moveTo(-8, -38).lineTo(-4, -52).lineTo(0, -40).lineTo(4, -52).lineTo(8, -38)
        .stroke({width: 2, color: on ? 0xb45309 : STEEL});
    g.ellipse(-8, -55, 5, 8).fill({color: 0xffffff, alpha: 0.6});
};

export default {
    type: 'lamp',
    build: (view, params) => {
        view.look.on = params.on;
        view.parts.bulb = view.art.addChild(make(drawBulb, params.on));
        view.art.addChild(make(drawStand));
    },
    sync: (view, inst) => {
        if (inst.state.on !== view.look.on) {
            view.look.on = inst.state.on;
            view.parts.bulb.destroy();
            view.parts.bulb = view.art.addChildAt(make(drawBulb, view.look.on), 0);
        }
        if (view.look.on) view.parts.bulb.alpha = 0.85 + 0.15 * Math.sin(performance.now() / 120);
    }
};

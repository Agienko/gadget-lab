import {STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";

export default {
    type: 'wall',
    draw: (g, p) => {
        g.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 6).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
        g.roundRect(-p.w / 2 + 4, -p.h / 2 + 4, p.w - 8, Math.min(6, p.h - 8), 3).fill({color: STEEL_LIGHT, alpha: 0.8});
        if (p.w > 60 && p.h > 26) {
            for (let x = -p.w / 2 + 16; x < p.w / 2 - 8; x += 40) g.circle(x, p.h / 2 - 9, 2.5).fill(STEEL_DARK);
        }
    }
};

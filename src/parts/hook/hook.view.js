import {STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";

export default {
    type: 'hook',
    draw: g => {
        g.roundRect(-22, -22, 44, 12, 4).fill(STEEL).stroke({width: 2, color: STEEL_DARK});
        g.circle(-14, -16, 2.5).fill(STEEL_LIGHT);
        g.circle(14, -16, 2.5).fill(STEEL_LIGHT);
        g.circle(0, 2, 9).stroke({width: 5, color: STEEL_DARK});
        g.circle(-3, -2, 2).fill(STEEL_LIGHT);
    }
};

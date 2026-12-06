import {STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {PULLEY_RADIUS} from "./pulley.js";

const R = PULLEY_RADIUS;

/** A spoked wheel; it turns with its body, so the spokes show the spin. */
export default {
    type: 'pulley',
    draw: g => {
        g.circle(0, 0, R).fill(0xf59e0b).stroke({width: 4, color: 0xb45309});
        g.circle(0, 0, R - 9).fill(0xfcd34d).stroke({width: 3, color: 0xb45309});
        for (let i = 0; i < 3; i++) {
            const a = i * Math.PI / 3;
            g.moveTo(Math.cos(a) * (R - 10), Math.sin(a) * (R - 10))
                .lineTo(-Math.cos(a) * (R - 10), -Math.sin(a) * (R - 10))
                .stroke({width: 5, color: 0xb45309});
        }
        g.circle(0, 0, 10).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
        g.circle(-3, -3, 3).fill(STEEL_LIGHT);
    }
};

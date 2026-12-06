import {WOOD, WOOD_DARK, WOOD_LIGHT} from "../shared/draw.js";
import {RAMP_H, rampCurve} from "./ramp.js";

export default {
    type: 'ramp',
    draw: (g, p) => {
        const curve = rampCurve(p.dir);
        const bottom = RAMP_H / 2;
        const first = curve[0], last = curve[curve.length - 1];
        const outline = [...curve.flatMap(c => [c.x, c.y]), last.x, bottom, first.x, bottom];
        g.poly(outline).fill(WOOD).stroke({width: 4, color: WOOD_DARK, join: 'round'});
        // Struts under the deck.
        for (let i = 3; i < curve.length - 1; i += 3) {
            const c = curve[i];
            g.moveTo(c.x, c.y + 8).lineTo(c.x, bottom - 4).stroke({width: 3, color: WOOD_DARK, alpha: 0.5});
        }
        // Painted running surface along the curve.
        g.moveTo(first.x, first.y);
        for (const c of curve) g.lineTo(c.x, c.y);
        g.stroke({width: 7, color: 0xef4444, cap: 'round', join: 'round'});
        g.moveTo(first.x, first.y - 1);
        for (const c of curve) g.lineTo(c.x, c.y - 1);
        g.stroke({width: 2, color: WOOD_LIGHT, alpha: 0.8, cap: 'round', join: 'round'});
    }
};

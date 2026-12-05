import {STEEL, STEEL_DARK} from "../shared/draw.js";

export default {
    type: 'spikes',
    draw: (g, p) => {
        g.roundRect(-p.w / 2, 5, p.w, 10, 3).fill(STEEL_DARK);
        const n = Math.max(2, Math.round(p.w / 22));
        const step = p.w / n;
        for (let i = 0; i < n; i++) {
            const x = -p.w / 2 + i * step;
            g.poly([x, 6, x + step / 2, -15, x + step, 6]).fill(0xcbd5e1).stroke({width: 2, color: STEEL});
        }
    }
};

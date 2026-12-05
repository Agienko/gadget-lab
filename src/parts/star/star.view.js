import {starPoints} from "../shared/draw.js";

export default {
    type: 'star',
    draw: g => {
        g.poly(starPoints(30, 13)).fill(0xfacc15).stroke({width: 4, color: 0xf59e0b, join: 'round'});
        g.poly(starPoints(14, 6)).fill({color: 0xffffff, alpha: 0.45});
    },
    // Wobbles until collected.
    sync: (view, inst) => {
        if (!inst.state.collected) view.art.rotation = Math.sin(performance.now() / 300) * 0.15;
    }
};

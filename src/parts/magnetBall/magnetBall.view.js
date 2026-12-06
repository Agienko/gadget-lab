import {POLE_COLORS} from "../barMagnet/barMagnet.js";
import {drawPoleLetter} from "../barMagnet/barMagnet.view.js";
import {MAGNET_BALL_R} from "./magnetBall.js";

const DARK = {N: 0x7f1d1d, S: 0x1e3a8a};

const draw = (g, params) => {
    const r = MAGNET_BALL_R;
    g.circle(0, 0, r).fill(POLE_COLORS[params.pole]).stroke({width: 4, color: DARK[params.pole]});
    g.circle(0, 0, r * 0.62).stroke({width: 2, color: 0xffffff, alpha: 0.35});
    drawPoleLetter(g, params.pole, 0, 1, 1);
    g.circle(-r * 0.36, -r * 0.4, r * 0.2).fill({color: 0xffffff, alpha: 0.45});
};

export default {type: 'magnetBall', draw};

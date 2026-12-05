import {drawBall} from "../shared/draw.js";

export default {
    type: 'bouncyBall',
    draw: g => drawBall(g, 26, 0x22c55e, 0x15803d, 0xfef08a)
};

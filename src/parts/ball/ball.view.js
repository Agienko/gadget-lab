import {drawBall} from "../shared/draw.js";

export default {
    type: 'ball',
    draw: g => drawBall(g, 30, 0xef4444, 0xb91c1c, 0xffffff)
};

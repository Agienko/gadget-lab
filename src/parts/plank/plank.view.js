import {drawPlank} from "../shared/draw.js";

export default {
    type: 'plank',
    draw: (g, p) => drawPlank(g, p.len, 22)
};

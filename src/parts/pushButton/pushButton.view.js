import {drawBolt, drawPad, make, STEEL_DARK} from "../shared/draw.js";
import {PUSH_W} from "./pushButton.js";

const drawBase = g => {
    drawPad(g, -PUSH_W / 2 - 3, 10, 12, 12);
    drawPad(g, PUSH_W / 2 + 3, 10, 12, 12);
    g.roundRect(-PUSH_W / 2, 0, PUSH_W, 20, 5).fill(STEEL_DARK).stroke({width: 2, color: 0x1e293b});
};

const drawCap = g => {
    g.roundRect(-35, -12, 70, 14, 7).fill(0xfacc15).stroke({width: 3, color: 0xa16207});
    g.roundRect(-28, -10, 22, 4, 2).fill({color: 0xffffff, alpha: 0.5});
    drawBolt(g, 8, -5, 0.6, 0xffffff);
};

export default {
    type: 'pushButton',
    build: view => {
        view.parts.cap = view.art.addChild(make(drawCap));
        view.art.addChild(make(drawBase));
    },
    // The cap goes down only while something presses it.
    sync: (view, inst) => {
        view.parts.cap.y = inst.state.held > 0 ? 7 : 0;
    }
};

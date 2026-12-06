import {drawBolt, drawPad, make} from "../shared/draw.js";
import {BATTERY_H, BATTERY_W} from "./battery.js";

const draw = g => {
    const w = BATTERY_W, h = BATTERY_H;
    drawPad(g, -w / 2 - 5, 0, 12, 20);
    drawPad(g, w / 2 + 5, 0, 12, 24);
    g.roundRect(-w / 2, -h / 2, w, h, 10).fill(0x1f2937).stroke({width: 3, color: 0x0f172a});
    g.roundRect(w / 2 - 34, -h / 2, 34, h, 10).fill(0xf59e0b).stroke({width: 3, color: 0x0f172a});
    g.rect(w / 2 - 34, -h / 2 + 1.5, 10, h - 3).fill(0xf59e0b);
    g.roundRect(-w / 2 + 6, -h / 2 + 5, w - 12, 6, 3).fill({color: 0xffffff, alpha: 0.25});
    // − and + marks
    g.rect(-w / 2 + 10, -2, 14, 4).fill(0xffffff);
    g.rect(w / 2 - 24, -2, 14, 4).fill(0x1f2937);
    g.rect(w / 2 - 19, -7, 4, 14).fill(0x1f2937);
    drawBolt(g, -6, 0, 1.3);
};

export default {type: 'battery', draw};

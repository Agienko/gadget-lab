import {Graphics} from "pixi.js";
import {make} from "../shared/draw.js";
import {BAR_H, BAR_W, POLE_COLORS} from "./barMagnet.js";

const OTHER = {N: 'S', S: 'N'};

/** A pole letter drawn with lines (no fonts needed). */
export const drawPoleLetter = (g, pole, x, y, s = 1, color = 0xffffff) => {
    const st = {width: 3.5 * s, color, cap: 'round', join: 'round'};
    if (pole === 'N') {
        g.moveTo(x - 6 * s, y + 8 * s).lineTo(x - 6 * s, y - 8 * s).lineTo(x + 6 * s, y + 8 * s).lineTo(x + 6 * s, y - 8 * s).stroke(st);
    } else {
        g.moveTo(x + 6 * s, y - 6 * s).bezierCurveTo(x + 2 * s, y - 10 * s, x - 7 * s, y - 9 * s, x - 6 * s, y - 3 * s)
            .bezierCurveTo(x - 5 * s, y + 2 * s, x + 6 * s, y - 1 * s, x + 6 * s, y + 4 * s)
            .bezierCurveTo(x + 6 * s, y + 10 * s, x - 3 * s, y + 10 * s, x - 7 * s, y + 6 * s).stroke(st);
    }
};

const draw = (g, params) => {
    const face = params.pole, back = OTHER[face];
    const w = BAR_W, h = BAR_H;
    // Back half: the other pole; front half (the face, down at angle 0): this pole.
    g.roundRect(-w / 2, -h / 2, w, h, 8).fill(POLE_COLORS[back]);
    g.roundRect(-w / 2, 0, w, h / 2, 8).fill(POLE_COLORS[face]);
    g.rect(-w / 2, 0, w, h / 4).fill(POLE_COLORS[face]);
    g.roundRect(-w / 2, -h / 2, w, h, 8).stroke({width: 3, color: 0x1e293b});
    g.moveTo(-w / 2, 0).lineTo(w / 2, 0).stroke({width: 2, color: 0x1e293b});
    g.roundRect(-w / 2 + 6, -h / 2 + 3, w - 12, 3, 2).fill({color: 0xffffff, alpha: 0.4});
    drawPoleLetter(g, back, -34, -h / 4, 0.7);
    drawPoleLetter(g, face, 0, h / 4, 0.9);
    // Field lines in front of the face.
    for (const r of [18, 30]) g.arc(0, h / 2, r, 0.2 * Math.PI, 0.8 * Math.PI).stroke({width: 2, color: POLE_COLORS[face], alpha: 0.35});
};

export default {type: 'barMagnet', draw};

import {Graphics} from "pixi.js";
import {make} from "../shared/draw.js";
import {drawPulley} from "../gear/gear.view.js";
import {BELT_R} from "./belt.js";

const RUBBER = 0x27272a, MARK = 0xfacc15, GAP = 28;

/** The rubber loop: straight, or crossed in an X between the pulleys (turns the other way). */
const drawLoop = (g, len, cross) => {
    const l = -len / 2, r = len / 2;
    const style = {width: 7, color: RUBBER, cap: 'round'};
    g.arc(l, 0, BELT_R, Math.PI / 2, Math.PI * 1.5).stroke(style);
    g.arc(r, 0, BELT_R, -Math.PI / 2, Math.PI / 2).stroke(style);
    if (cross) g.moveTo(l, -BELT_R).lineTo(r, BELT_R).moveTo(l, BELT_R).lineTo(r, -BELT_R).stroke(style);
    else g.moveTo(l, -BELT_R).lineTo(r, -BELT_R).moveTo(l, BELT_R).lineTo(r, BELT_R).stroke(style);
};

/** Yellow marks running along the two straight runs of the belt. */
const drawMarks = (view, shift) => {
    const {len = 100, cross} = view.spec;
    const g = view.parts.marks.clear();
    const off = ((shift % GAP) + GAP) % GAP;
    // Top run (bottom-to-top diagonal when crossed) moves from left to right when turning clockwise.
    const runs = cross ? [[-BELT_R, BELT_R, 1], [BELT_R, -BELT_R, -1]] : [[-BELT_R, -BELT_R, 1], [BELT_R, BELT_R, -1]];
    for (const [y0, y1, dir] of runs) {
        for (let d = off; d < len; d += GAP) {
            const t = dir > 0 ? d / len : 1 - d / len;
            g.circle(-len / 2 + t * len, y0 + (y1 - y0) * t, 3);
        }
    }
    g.fill({color: MARK, alpha: 0.95});
};

export default {
    type: 'belt',
    build: view => {
        const {len = 100, cross} = view.spec;
        view.parts.pulleys = [-1, 1].map(side => {
            const p = view.art.addChild(make(drawPulley));
            p.x = side * len / 2;
            return p;
        });
        view.art.addChild(make(drawLoop, len, cross));
        view.parts.marks = view.art.addChild(new Graphics());
        drawMarks(view, 0);
    },
    sync: (view, inst) => {
        const turn = inst.state.turn;
        const [a, b] = view.parts.pulleys;
        a.rotation = turn;
        b.rotation = view.spec.cross ? -turn : turn;
        drawMarks(view, turn * BELT_R);
    }
};

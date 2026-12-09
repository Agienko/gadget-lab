import {Graphics} from "pixi.js";
import {make} from "../shared/draw.js";
import {drawPulley} from "../gear/gear.view.js";
import {BELT_R} from "./belt.js";
import {COLORS} from "../../ui/theme.js";

const RUBBER = 0x27272a, MARK = 0xfacc15, GAP = 28;

/**
 * Points of the rubber loop around two pulleys len apart, r from the middle line:
 * straight, or crossed in an X (turns the other way). No point is repeated: a zero-length
 * segment gives NaN vertices in Pixi's stroke, which some Android GPUs draw as long smears.
 */
const loopPoints = (len, r, cross, at = (x, y) => [x, y]) => {
    const half = Math.max(len, 1) / 2, n = 16, pts = [];
    for (let i = 0; i <= n; i++) {
        const a = cross ? Math.PI / 2 - Math.PI * i / n : -Math.PI / 2 + Math.PI * i / n;
        pts.push(...at(half + Math.cos(a) * r, Math.sin(a) * r));
    }
    for (let i = 0; i <= n; i++) {
        const a = Math.PI / 2 + Math.PI * i / n;
        pts.push(...at(-half + Math.cos(a) * r, Math.sin(a) * r));
    }
    return pts;
};

/** The rubber loop: straight, or crossed in an X between the pulleys. */
const drawLoop = (g, len, cross) => {
    g.poly(loopPoints(len, BELT_R, cross), true).stroke({width: 7, color: RUBBER, join: 'round'});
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
    /**
     * The belt being stretched by the link tool from one axle to another (or to the pointer):
     * the real loop with its marks, a green halo when it fits, red when it is too long.
     */
    linkPreview: (g, from, to, ok) => {
        const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy);
        const cos = len ? dx / len : 1, sin = len ? dy / len : 0;
        const cx = (from.x + to.x) / 2, cy = (from.y + to.y) / 2;
        // Points are turned by hand: arcs drawn under a Graphics transform came out bent.
        const at = (x, y) => [cx + x * cos - y * sin, cy + x * sin + y * cos];
        const color = ok ? COLORS.green : COLORS.red;
        g.poly(loopPoints(len, BELT_R + 7, false, at), true).stroke({width: 6, color, alpha: 0.45, join: 'round'});
        g.poly(loopPoints(len, BELT_R, false, at), true).stroke({width: 7, color: ok ? RUBBER : COLORS.red, alpha: 0.85, join: 'round'});
        for (const y of [-BELT_R, BELT_R]) {
            for (let d = GAP / 2; d < len; d += GAP) g.circle(...at(-len / 2 + d, y), 3);
        }
        g.fill({color: MARK, alpha: 0.8});
    },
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

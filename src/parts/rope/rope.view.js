import {make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {Graphics} from "pixi.js";
import {rad} from "../shared/physics.js";
import {isTied} from "./rope.js";

const ROPE = 0xc08a4a, ROPE_DARK = 0x7c4a1e;

const drawHook = (g, len) => {
    const y = -len / 2;
    g.roundRect(-18, y - 12, 36, 10, 4).fill(STEEL).stroke({width: 2, color: STEEL_DARK});
    g.circle(0, y + 2, 8).stroke({width: 4, color: STEEL_DARK});
    g.circle(-3, y - 1, 2).fill(STEEL_LIGHT);
};

/** A rope piece from a to b; sag > 0 bends it down (world down given in local coordinates). */
const strand = (g, a, b, sag = 0, down = {x: 0, y: 1}) => {
    g.moveTo(a.x, a.y);
    if (sag > 1) {
        const c = {x: (a.x + b.x) / 2 + down.x * sag, y: (a.y + b.y) / 2 + down.y * sag};
        g.quadraticCurveTo(c.x, c.y, b.x, b.y);
    } else {
        g.lineTo(b.x, b.y);
    }
};

const stroke = (g, path) => {
    path();
    g.stroke({width: 7, color: ROPE_DARK, cap: 'round'});
    path();
    g.stroke({width: 3, color: ROPE, cap: 'round'});
};

const drawRope = (g, a, b, sag, down) => {
    stroke(g, () => strand(g, a, b, sag, down));
    g.circle(b.x, b.y, 6).fill(ROPE_DARK);
};

/** A tied rope between its two knots, in the view's local frame (x axis along the rope). */
const drawTied = (g, spec, a, b, slack = 0) => {
    const angle = rad(spec.angle ?? 0);
    const down = {x: Math.sin(angle), y: Math.cos(angle)};
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    stroke(g, () => strand(g, a, b, 4 + Math.sqrt(slack * Math.max(len, 40)) / 2, down));
    g.circle(a.x, a.y, 6).fill(ROPE_DARK);
    g.circle(b.x, b.y, 6).fill(ROPE_DARK);
};

export default {
    type: 'rope',
    build: (view, params) => {
        view.parts.rope = view.art.addChild(new Graphics());
        const spec = view.spec;
        if (isTied(spec)) {
            const len = spec.len ?? 60;
            drawTied(view.parts.rope, spec, {x: -len / 2, y: 0}, {x: len / 2, y: 0});
            return;
        }
        const len = params.len ?? 200;
        drawRope(view.parts.rope, {x: 0, y: -len / 2 + 8}, {x: 0, y: len / 2});
        view.art.addChild(make(drawHook, len));
    },
    sync: (view, inst) => {
        const {spec, state} = inst;
        const a = rad(spec.angle ?? 0);
        const cos = Math.cos(-a), sin = Math.sin(-a);
        // World point → the view's own (rotated) frame.
        const local = p => {
            const x = p.x - spec.x, y = p.y - spec.y;
            return {x: x * cos - y * sin, y: x * sin + y * cos};
        };
        const down = {x: -sin, y: cos};
        const g = view.parts.rope.clear();
        if (isTied(spec)) {
            if (state.cut) {
                // Two short ends dangle from the knots.
                const len = spec.len ?? 60;
                for (const kx of [-len / 2, len / 2]) {
                    const knot = {x: kx, y: 0};
                    stroke(g, () => strand(g, knot, {x: knot.x + down.x * 26, y: knot.y + down.y * 26}));
                    g.circle(knot.x, knot.y, 6).fill(ROPE_DARK);
                }
                return;
            }
            if (state.tie) {
                drawTied(g, spec, local(tieWorld(state.tie, 'A')), local(tieWorld(state.tie, 'B')), state.slack);
                return;
            }
            const len = spec.len ?? 60;
            drawTied(g, spec, {x: -len / 2, y: 0}, {x: len / 2, y: 0});
            return;
        }
        const hook = {x: 0, y: -(spec.params.len ?? 200) / 2 + 8};
        if (state.tie) {
            const end = local({x: state.tie.bodyB.position.x + state.tie.pointB.x, y: state.tie.bodyB.position.y + state.tie.pointB.y});
            drawRope(g, hook, end, Math.sqrt(state.slack * (spec.params.len ?? 200)) / 2, down);
        } else if (state.cut) {
            // After a cut the top piece hangs from the hook and the rest stays on the part.
            const top = Math.max(10, state.cut.top);
            stroke(g, () => strand(g, hook, {x: hook.x + down.x * top, y: hook.y + down.y * top}));
        } else {
            drawRope(g, hook, {x: 0, y: (spec.params.len ?? 200) / 2});
        }
    }
};

/** A tie end in world coordinates: the body it holds plus the offset (or the fixed point). */
const tieWorld = (tie, side) => {
    const body = tie[`body${side}`], point = tie[`point${side}`];
    return body ? {x: body.position.x + point.x, y: body.position.y + point.y} : point;
};

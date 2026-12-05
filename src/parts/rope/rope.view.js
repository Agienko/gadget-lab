import {make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {Graphics} from "pixi.js";
import {rad} from "../shared/physics.js";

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

export default {
    type: 'rope',
    build: (view, params) => {
        view.parts.rope = view.art.addChild(new Graphics());
        drawRope(view.parts.rope, {x: 0, y: -params.len / 2 + 8}, {x: 0, y: params.len / 2});
        view.art.addChild(make(drawHook, params.len));
    },
    sync: (view, inst) => {
        const {spec, state} = inst;
        const a = rad(spec.angle);
        const cos = Math.cos(-a), sin = Math.sin(-a);
        // World point → the view's own (rotated) frame.
        const local = p => {
            const x = p.x - spec.x, y = p.y - spec.y;
            return {x: x * cos - y * sin, y: x * sin + y * cos};
        };
        const down = {x: -sin, y: cos};
        const hook = {x: 0, y: -spec.params.len / 2 + 8};
        const g = view.parts.rope.clear();
        if (state.tie) {
            const end = local({x: state.tie.bodyB.position.x + state.tie.pointB.x, y: state.tie.bodyB.position.y + state.tie.pointB.y});
            drawRope(g, hook, end, Math.sqrt(state.slack * spec.params.len) / 2, down);
        } else if (state.cut) {
            // After a cut the top piece hangs from the hook and the rest stays on the part.
            const top = Math.max(10, state.cut.top);
            stroke(g, () => strand(g, hook, {x: hook.x + down.x * top, y: hook.y + down.y * top}));
        } else {
            drawRope(g, hook, {x: 0, y: spec.params.len / 2});
        }
    }
};

import Matter from 'matter-js';
import {isActiveBody, placeStatic, rect, Vector} from "../shared/physics.js";
import {cutRope, ropeLine} from "../rope/rope.js";

const {Body, Query} = Matter;

/** Width of the check when a button snaps the scissors: they reach about 50 px past the blades. */
const SNAP_REACH = 100;
/** How fast a part must hit the scissors (handle or blades) to make them snap. */
const HIT_SPEED = 2;

/** Closest point to p on the segment a–b. */
const closestOnSegment = (p, a, b) => {
    const ab = Vector.sub(b, a);
    const t = Math.max(0, Math.min(1, Vector.dot(Vector.sub(p, a), ab) / (Vector.magnitudeSquared(ab) || 1)));
    return Vector.add(a, Vector.mult(ab, t));
};

/** Ropes whose line crosses the blades right now (rayWidth widens the check). */
const ropesThrough = (inst, sim, rayWidth) => {
    const jaw = inst.state.jaw;
    const found = [];
    for (const other of sim.instances.values()) {
        if (other.removed || other.spec.type !== 'rope' || !other.state.tie) continue;
        const {hook, end} = ropeLine(other);
        if (Query.ray([jaw], hook, end, rayWidth).length) found.push({rope: other, hook, end});
    }
    return found;
};

const cut = (inst, sim, {rope, hook, end}) => cutRope(rope, sim, closestOnSegment(inst.state.jaw.position, hook, end));

/**
 * Scissors cut in three cases:
 *  - a rope runs into the blades during the run (a rope already lying in them at the start is left alone);
 *  - a moving part hits the scissors: they snap shut once, with a longer reach;
 *  - a linked button snaps them the same way.
 */
export default {
    type: 'scissors',
    tags: ['scissors', 'static', 'powered'],
    dynamic: false,
    rotatable: true,
    defaults: {},
    size: () => ({w: 110, h: 60}),
    create: spec => {
        const {x, y} = spec;
        const handle = rect(x - 30, y, 44, 36, {isStatic: true, chamfer: {radius: 10}});
        const jaw = rect(x + 28, y, 52, 40, {isStatic: true, isSensor: true});
        jaw.plugin.role = 'jaw';
        return {body: handle, bodies: placeStatic([handle, jaw], spec), state: {jaw, snap: false, snips: 0, inside: null}};
    },
    toggle: inst => { inst.state.snap = true; },
    collide: (inst, own, other, pair, sim, phase) => {
        if (phase !== 'start' || !isActiveBody(other)) return;
        const v = Body.getVelocity(other.parent);
        if (Math.hypot(v.x, v.y) >= HIT_SPEED) inst.state.snap = true;
    },
    after: (inst, sim) => {
        const state = inst.state;
        const through = ropesThrough(inst, sim, 1);
        const now = new Set(through.map(t => t.rope));
        // The first step only notes the ropes that start in the blades.
        const entered = state.inside ? through.filter(t => !state.inside.has(t.rope)) : [];
        state.inside = now;
        const snap = state.snap;
        state.snap = false;
        const toCut = snap ? ropesThrough(inst, sim, SNAP_REACH) : entered;
        toCut.forEach(t => cut(inst, sim, t));
        if (toCut.length || snap) state.snips++;
    }
};

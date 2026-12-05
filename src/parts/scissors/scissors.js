import Matter from 'matter-js';
import {placeStatic, rect, Vector} from "../shared/physics.js";
import {cutRope, ropeLine} from "../rope/rope.js";

const {Query} = Matter;

/** Width of the check when a button snaps the scissors: they reach about 50 px past the blades. */
const SNAP_REACH = 100;

/** Closest point to p on the segment a–b. */
const closestOnSegment = (p, a, b) => {
    const ab = Vector.sub(b, a);
    const t = Math.max(0, Math.min(1, Vector.dot(Vector.sub(p, a), ab) / (Vector.magnitudeSquared(ab) || 1)));
    return Vector.add(a, Vector.mult(ab, t));
};

/** Cut every rope whose line crosses the blades (rayWidth widens the check). */
const cutRopes = (inst, sim, rayWidth) => {
    const jaw = inst.state.jaw;
    let cut = false;
    for (const other of sim.instances.values()) {
        if (other.removed || other.spec.type !== 'rope' || !other.state.tie) continue;
        const {hook, end} = ropeLine(other);
        if (!Query.ray([jaw], hook, end, rayWidth).length) continue;
        cutRope(other, sim, closestOnSegment(jaw.position, hook, end));
        cut = true;
    }
    return cut;
};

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
        return {body: handle, bodies: placeStatic([handle, jaw], spec), state: {jaw, snap: false, snips: 0}};
    },
    // A linked button makes the scissors snap shut once, with a longer reach.
    toggle: inst => { inst.state.snap = true; },
    after: (inst, sim) => {
        const snap = inst.state.snap;
        inst.state.snap = false;
        if (cutRopes(inst, sim, snap ? SNAP_REACH : 1) || snap) inst.state.snips++;
    }
};

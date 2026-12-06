import Matter from 'matter-js';
import {rad, Vector} from "./physics.js";

const {Composite, Query} = Matter;

/**
 * Fire and light, shared by the parts that make or use them. The simulation
 * collects them once per step (src/sim/simulation.js):
 *   def.flames(inst) → [{x, y, r}]   flames burning right now (candle, rocket exhaust)
 *   def.light(inst)  → {x, y, range} | null   light shining right now (bulb, lamp)
 * and keeps them in sim.flames / sim.lights, each with its inst.
 * Parts a fuse cord can be put on name where (in build mode, from the spec):
 *   def.firePoints(spec) → [{x, y}]   board coordinates (candle wick, piezo spark, rocket tail, rope)
 */

/** A point given in a part's own frame (angle 0) → board coordinates. */
export const toWorld = (spec, p) => Vector.add({x: spec.x, y: spec.y}, Vector.rotate(p, rad(spec.angle ?? 0)));

/** A point given in a moving body's frame → board coordinates. */
export const onBody = (body, p) => Vector.add(body.position, Vector.rotate(p, body.angle));

/** The first flame of another part within reach of a point (reach is added to the flame's radius), or null. */
export const flameAt = (sim, p, reach, self) => {
    for (const f of sim.flames ?? []) {
        if (f.inst === self) continue;
        if (Math.hypot(f.x - p.x, f.y - p.y) <= f.r + reach) return f;
    }
    return null;
};

/** Distance from p to the segment a–b, and the closest point on it. */
export const toSegment = (p, a, b) => {
    const ab = Vector.sub(b, a);
    const t = Math.max(0, Math.min(1, Vector.dot(Vector.sub(p, a), ab) / (Vector.magnitudeSquared(ab) || 1)));
    const q = Vector.add(a, Vector.mult(ab, t));
    return {dist: Vector.magnitude(Vector.sub(p, q)), at: q, t};
};

/** Whether anything solid stands between a light and a point (it casts a shadow there). */
export const shaded = (sim, from, to, ignore) => {
    const bodies = Composite.allBodies(sim.world).filter(b =>
        !b.isSensor && b.label !== 'bound' && !ignore.includes(b.plugin.inst));
    return Query.ray(bodies, from, to, 1).length > 0;
};

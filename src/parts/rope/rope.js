import Matter from 'matter-js';
import {Constraint, isDynamicBody, rad, rect, Vector} from "../shared/physics.js";
import {toSegment} from "../shared/fire.js";

/** Steps a flame has to lick a rope before it burns through. */
export const BURN_STEPS = 30;

const {Composite, Query} = Matter;

/** Length of the old, freely placed rope when a level gives none. */
const DEFAULT_LEN = 200;
const lenOf = spec => spec.params?.len ?? DEFAULT_LEN;

/**
 * Two kinds of rope:
 *  - tied (new): put on two tie points by tapping them, like a wire on two contacts —
 *    from / fromTie and to / toTie (part ids and the index of the point, def.tiePoints).
 *    It ties a balloon to a crate, a ball to a hook... and pulls, but never pushes.
 *  - legacy: placed at x/y, hangs from a fixed hook and ties itself at the start of a
 *    run to whatever moving part lies under its free end (older levels).
 */
export const isTied = spec => spec.from !== undefined;

/** Unit vector from the hook to the free end: straight down at angle 0 (legacy rope). */
const ropeDir = spec => {
    const a = rad(spec.angle ?? 0);
    return {x: -Math.sin(a), y: Math.cos(a)};
};

/** Hook and free end of the rope as placed. Legacy hangs down; a tied one lies along its points. */
export const ropeEnds = spec => {
    const mid = {x: spec.x, y: spec.y};
    if (isTied(spec)) {
        const a = rad(spec.angle ?? 0);
        const half = Vector.mult({x: Math.cos(a), y: Math.sin(a)}, (spec.len ?? 0) / 2);
        return {hook: Vector.sub(mid, half), end: Vector.add(mid, half)};
    }
    const half = Vector.mult(ropeDir(spec), lenOf(spec) / 2);
    return {hook: Vector.sub(mid, half), end: Vector.add(mid, half)};
};

/** One end of the tie as it is now: the body it holds (or the fixed point). */
const tieEnd = (body, point) => body ? Vector.add(body.position, point) : point;

/** Where the rope goes right now: both ends follow what they are tied to. */
export const ropeLine = inst => {
    const tie = inst.state.tie;
    if (tie) return {hook: tieEnd(tie.bodyA, tie.pointA), end: tieEnd(tie.bodyB, tie.pointB)};
    return ropeEnds(inst.spec);
};

/** The tie point of a part instance (def.tiePoints), by index. */
const tiePointOf = (inst, index) => inst?.def.tiePoints?.(inst.spec)?.[index ?? 0];

/** A tied rope: a pull-only constraint between its two parts (made at the start of a run). */
const tieLinked = (inst, sim) => {
    const spec = inst.spec;
    const a = sim.get(spec.from), b = sim.get(spec.to);
    if (!a || !b || a.removed || b.removed) return;
    const pa = tiePointOf(a, spec.fromTie), pb = tiePointOf(b, spec.toTie);
    if (!pa || !pb) return;
    const bodyA = a.def.dynamic ? a.body : null;
    const bodyB = b.def.dynamic ? b.body : null;
    if (!bodyA && !bodyB) return;
    const tie = Constraint.create({
        ...(bodyA ? {bodyA, pointA: Vector.sub(pa, bodyA.position)} : {pointA: pa}),
        ...(bodyB ? {bodyB, pointB: Vector.sub(pb, bodyB.position)} : {pointB: pb}),
        length: Math.hypot(pb.x - pa.x, pb.y - pa.y), stiffness: 1, damping: 0.02
    });
    inst.state.tie = tie;
    inst.constraints.push(tie);
    Composite.add(sim.world, tie);
};

/** Legacy rope: at the start of a run, tie the free end to whatever moving part lies under it. */
const tieUp = (inst, sim) => {
    inst.state.tied = true;
    if (isTied(inst.spec)) return tieLinked(inst, sim);
    const {hook, end} = ropeEnds(inst.spec);
    const bodies = [];
    for (const other of sim.instances.values()) {
        if (other === inst || other.removed || !other.def.dynamic) continue;
        bodies.push(...other.bodies.filter(isDynamicBody));
    }
    const target = Query.point(bodies, end)[0];
    if (!target) return;
    const tie = Constraint.create({
        pointA: hook, bodyB: target, pointB: Vector.sub(end, target.position),
        length: lenOf(inst.spec), stiffness: 1, damping: 0.02
    });
    inst.state.tie = tie;
    inst.constraints.push(tie);
    Composite.add(sim.world, tie);
};

/** Take the tie out of the world (a cut, or a tied part that is gone). */
const untie = (inst, sim) => {
    const {tie} = inst.state;
    inst.state.tie = null;
    Composite.remove(sim.world, tie);
    inst.constraints = inst.constraints.filter(c => c !== tie);
};

/** Cut the rope at a point (scissors; a flame burns it: event 'burn'). */
export const cutRope = (inst, sim, at, event = 'snip') => {
    const {tie} = inst.state;
    if (!tie || inst.state.cut) return;
    const {hook} = ropeLine(inst);
    inst.state.cut = {at, top: Vector.magnitude(Vector.sub(at, hook))};
    untie(inst, sim);
    sim.emit(event, {inst, x: at.x, y: at.y});
};

export default {
    type: 'rope',
    tags: ['rope'],
    dynamic: false,
    rotatable: true,
    resizable: ['len'],
    defaults: {},
    size: (p, spec) => (spec && isTied(spec) ? {w: Math.max(spec.len ?? 40, 10), h: 26} : {w: 30, h: p.len ?? DEFAULT_LEN}),
    // The points a tied rope goes on: the other parts' def.tiePoints (balloon knot, crate top, hook...).
    link: {pointsFrom: 'tiePoints', keys: ['fromTie', 'toTie'], fits: len => len >= 30 && len <= 520, pick: 55,
        exclusive: false, sag: len => 10 + len * 0.03},
    /** A fuse cord goes on the middle of the rope: its fire burns the rope through. */
    firePoints: spec => [{x: spec.x, y: spec.y}],
    create: spec => {
        // Only an outline for placement checks: the rope itself is a constraint
        // made in tieUp(), and nothing bumps into it.
        const body = isTied(spec)
            ? rect(spec.x, spec.y, Math.max(1, spec.len ?? 1), 12, {isStatic: true, isSensor: true, angle: rad(spec.angle ?? 0)})
            : rect(spec.x, spec.y, 12, lenOf(spec), {isStatic: true, isSensor: true, angle: rad(spec.angle ?? 0)});
        return {body, bodies: [body], state: {tied: false, tie: null, cut: null, slack: 0, burn: 0}};
    },
    step: (inst, sim) => {
        if (!inst.state.tied) tieUp(inst, sim);
        const {tie} = inst.state;
        if (!tie) return;
        // A tied part that is gone (a popped balloon) lets the rope go.
        if (tie.bodyA?.plugin.inst?.removed || tie.bodyB?.plugin.inst?.removed) return untie(inst, sim);
        // A rope pulls but never pushes: it only acts when stretched.
        const {hook, end} = ropeLine(inst);
        const dist = Vector.magnitude(Vector.sub(end, hook));
        tie.stiffness = dist >= tie.length - 0.5 ? 1 : 0;
        inst.state.slack = Math.max(0, tie.length - dist);
        // A flame touching the rope burns it through after a moment.
        let hot = null;
        for (const f of sim.flames) {
            const near = toSegment(f, hook, end);
            if (near.dist <= f.r) { hot = near.at; break; }
        }
        inst.state.burn = hot ? inst.state.burn + 1 : 0;
        if (hot && inst.state.burn >= BURN_STEPS) cutRope(inst, sim, hot, 'burn');
    }
};

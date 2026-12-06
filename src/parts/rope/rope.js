import Matter from 'matter-js';
import {Constraint, isDynamicBody, rad, rect, Vector} from "../shared/physics.js";
import {toSegment} from "../shared/fire.js";

/** Steps a flame has to lick a rope before it burns through. */
export const BURN_STEPS = 30;

const {Composite, Query} = Matter;

/** Unit vector from the hook to the free end: straight down at angle 0. */
const ropeDir = spec => {
    const a = rad(spec.angle ?? 0);
    return {x: -Math.sin(a), y: Math.cos(a)};
};

/** Hook and free end of the rope as placed (the spec point is its middle). */
export const ropeEnds = spec => {
    const half = Vector.mult(ropeDir(spec), spec.params.len / 2);
    const mid = {x: spec.x, y: spec.y};
    return {hook: Vector.sub(mid, half), end: Vector.add(mid, half)};
};

/** Where the rope goes right now: from the hook to the tied point (or the free end). */
export const ropeLine = inst => {
    const {hook, end} = ropeEnds(inst.spec);
    const tie = inst.state.tie;
    return {hook, end: tie ? Vector.add(tie.bodyB.position, tie.pointB) : end};
};

/** At the start of a run, tie the free end to whatever moving part lies under it. */
const tieUp = (inst, sim) => {
    inst.state.tied = true;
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
        length: inst.spec.params.len, stiffness: 1, damping: 0.02
    });
    inst.state.tie = tie;
    inst.constraints.push(tie);
    Composite.add(sim.world, tie);
};

/** Cut the rope at a point (scissors; a flame burns it: event 'burn'). */
export const cutRope = (inst, sim, at, event = 'snip') => {
    const {tie} = inst.state;
    if (!tie || inst.state.cut) return;
    const {hook} = ropeEnds(inst.spec);
    inst.state.cut = {at, top: Vector.magnitude(Vector.sub(at, hook))};
    inst.state.tie = null;
    Composite.remove(sim.world, tie);
    inst.constraints = inst.constraints.filter(c => c !== tie);
    sim.emit(event, {inst, x: at.x, y: at.y});
};

export default {
    type: 'rope',
    tags: ['rope'],
    dynamic: false,
    rotatable: true,
    resizable: ['len'],
    defaults: {len: 200},
    size: p => ({w: 30, h: p.len}),
    /** A fuse cord goes on the middle of the rope: its fire burns the rope through. */
    firePoints: spec => [{x: spec.x, y: spec.y}],
    create: spec => {
        // Only an outline for placement checks: the rope itself is a constraint
        // made in tieUp(), and nothing bumps into it.
        const body = rect(spec.x, spec.y, 12, spec.params.len, {isStatic: true, isSensor: true, angle: rad(spec.angle ?? 0)});
        return {body, bodies: [body], state: {tied: false, tie: null, cut: null, slack: 0, burn: 0}};
    },
    step: (inst, sim) => {
        if (!inst.state.tied) tieUp(inst, sim);
        const {tie} = inst.state;
        if (!tie) return;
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

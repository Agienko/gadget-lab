import {BUCKET_W, bucketLoad, makeBucket} from "../bucket/bucket.js";
import {Body, isDynamicBody, rect, Vector} from "../shared/physics.js";

/** Distance between the two wheel axles; the ropes come down at the wheels' outer edges. */
export const HOIST_SPAN = 150;
export const HOIST_WHEEL_R = 22;
const ROPE_X = HOIST_SPAN / 2 + HOIST_WHEEL_R;
export const PAN_W = 120;
export const PAN_LIP_H = 34;
/** The rope is tied this far above the pan floor (a little bridle). */
export const PAN_BRIDLE = 62;
export const BEAM_H = 22;
export const PAN_FLOOR_H = 14;
const MIN_ROPE = 70;
/** The wheels have a brake: the rope never runs faster than this (px per 60 Hz frame). */
const MAX_RUN = 3.2;
/** Beam (wheel axles) sits this far below the top of the part's box. */
const TOP = 22;

export const hoistBuckets = ({bucketSide}) => [bucketSide === 'left' || bucketSide === 'both', bucketSide === 'right' || bucketSide === 'both'];

const hangOf = p => ({left: Math.max(MIN_ROPE, p.left), right: Math.max(MIN_ROPE, p.right)});

/** Unrotated size: two pans side by side, rope lengths decide the height. */
const sizeOf = p => {
    const {left, right} = hangOf(p);
    const width = hoistBuckets(p).some(Boolean) ? BUCKET_W : PAN_W;
    return {w: 2 * ROPE_X + width, h: TOP + Math.max(left, right) + PAN_BRIDLE + PAN_FLOOR_H / 2 + 6};
};

/** Layout in the part's own frame: wheel axles, beam centre and the pan floors as placed. */
export const hoistLocal = p => {
    const {left, right} = hangOf(p);
    const {h} = sizeOf(p);
    const y = -h / 2 + TOP;
    return {
        wheels: [{x: -HOIST_SPAN / 2, y}, {x: HOIST_SPAN / 2, y}],
        anchors: [{x: -ROPE_X, y}, {x: ROPE_X, y}],
        beamY: y - HOIST_WHEEL_R - BEAM_H / 2 + 6,
        pans: [{x: -ROPE_X, y: y + left + PAN_BRIDLE}, {x: ROPE_X, y: y + right + PAN_BRIDLE}]
    };
};

/** Where the wheels' axles are, in world coordinates. */
export const hoistAnchors = spec => {
    const {h} = sizeOf(spec.params);
    const y = spec.y - h / 2 + TOP;
    return [{x: spec.x - ROPE_X, y}, {x: spec.x + ROPE_X, y}];
};

/** A pan: floor and two lips, as one compound body. `y` is the floor centre. */
const makePan = (x, y) => {
    const opts = {friction: 0.7, chamfer: {radius: 4}};
    const floor = rect(x, y, PAN_W, PAN_FLOOR_H, opts);
    const lipL = rect(x - PAN_W / 2 + 5, y - PAN_LIP_H / 2, 10, PAN_LIP_H, opts);
    const lipR = rect(x + PAN_W / 2 - 5, y - PAN_LIP_H / 2, 10, PAN_LIP_H, opts);
    const pan = Body.create({parts: [floor, lipL, lipR], friction: 0.7, frictionAir: 0.01});
    Body.setDensity(pan, 0.002);
    return pan;
};

/** Mass of the pan plus everything resting on it (from the last step's contacts). */
const loadOf = (pan, touching) => pan.mass + [...touching].reduce((m, b) => m + b.mass, 0);

/**
 * "Блок з мотузкою": a beam with two wheels and one rope over them, a pan on
 * each end. The rope keeps its total length, so when one pan goes down the
 * other goes up: put something heavy in one pan to lift the other.
 */
export default {
    type: 'hoist',
    tags: ['hoist'],
    dynamic: true,
    rotatable: false,
    resizable: ['left', 'right'],
    defaults: {left: 200, right: 200, bucketSide: 'none'},
    editor: {options: [{key: 'bucketSide', values: ['none', 'left', 'right', 'both'], wide: true}]},
    size: sizeOf,
    create: spec => {
        const {left, right} = hangOf(spec.params);
        const [a, b] = hoistAnchors(spec);
        const beam = rect(spec.x, a.y - HOIST_WHEEL_R - BEAM_H / 2 + 6, HOIST_SPAN + 2 * HOIST_WHEEL_R + 20, BEAM_H, {
            isStatic: true, friction: 0.5, chamfer: {radius: 8}
        });
        const buckets = hoistBuckets(spec.params);
        const pans = [a, b].map((anchor, i) => {
            const makeEnd = buckets[i] ? makeBucket : makePan;
            return makeEnd(anchor.x, anchor.y + (i ? right : left) + PAN_BRIDLE);
        });
        // Swapping a pan for a bucket must not tip the empty hoist.
        if (buckets[0] !== buckets[1]) {
            const i = buckets[0] ? 0 : 1;
            Body.setMass(pans[i], pans[1 - i].mass);
        }
        pans.forEach((p, i) => { p.plugin.role = i ? 'right' : 'left'; });
        // The rope is tied to each pan this far from its centre of mass (in the pan's frame).
        const ties = pans.map((pan, i) => Vector.sub({x: pan.position.x, y: (i ? b : a).y + (i ? right : left)}, pan.position));
        return {
            body: beam,
            bodies: [beam, ...pans],
            state: {pans, buckets, ties, anchors: [a, b], total: left + right, touching: [new Set(), new Set()], turn: 0, start: [left, right]}
        };
    },
    collide: (inst, own, other) => {
        const i = {left: 0, right: 1}[own.plugin.role];
        if (i === undefined || inst.state.buckets[i] || !isDynamicBody(other) || other.parent.plugin.inst === inst) return;
        // Only what lies on top of the pan weighs it down.
        if (other.parent.position.y < inst.state.pans[i].position.y) inst.state.touching[i].add(other.parent);
    },
    // The rope is solved by hand after every physics step (Matter has no pulley joint):
    // if the two sides together got longer than the rope, pull both pans back along
    // their ropes, the lighter side gives more, and take out the velocity that stretches it.
    after: (inst, sim) => {
        const {pans, buckets, ties, anchors, total, touching} = inst.state;
        const m = pans.map((p, i) => buckets[i] ? p.mass + bucketLoad(p, sim.dynamicBodies()) : loadOf(p, touching[i]));
        touching.forEach(t => t.clear());
        const ends = pans.map((p, i) => Vector.add(p.position, Vector.rotate(ties[i], p.angle)));
        const d = ends.map((e, i) => Vector.magnitude(Vector.sub(e, anchors[i])));
        const u = ends.map((e, i) => Vector.div(Vector.sub(e, anchors[i]), d[i] || 1));
        const excess = d[0] + d[1] - total;
        if (excess > 0) {
            let len = [d[0] - excess * m[1] / (m[0] + m[1]), d[1] - excess * m[0] / (m[0] + m[1])];
            if (len[0] < MIN_ROPE) len = [MIN_ROPE, total - MIN_ROPE];
            if (len[1] < MIN_ROPE) len = [total - MIN_ROPE, MIN_ROPE];
            pans.forEach((p, i) => Body.translate(p, Vector.mult(u[i], len[i] - d[i])));
            const vr = pans.map((p, i) => Vector.dot(Body.getVelocity(p), u[i]));
            const stretch = vr[0] + vr[1];
            if (stretch > 0) {
                const dv = [-stretch * m[1] / (m[0] + m[1]), -stretch * m[0] / (m[0] + m[1])];
                pans.forEach((p, i) => Body.setVelocity(p, Vector.add(Body.getVelocity(p), Vector.mult(u[i], dv[i]))));
            }
        }
        if (excess > -2) {
            pans.forEach((p, i) => {
                const v = Body.getVelocity(p);
                const vr = Vector.dot(v, u[i]);
                if (Math.abs(vr) > MAX_RUN) Body.setVelocity(p, Vector.sub(v, Vector.mult(u[i], vr - Math.sign(vr) * MAX_RUN)));
            });
        }
        // Pans hang from a bridle above them: keep them roughly level.
        for (const p of pans) Body.setAngularVelocity(p, p.angularVelocity * 0.85 - p.angle * 0.05);
        // How far the rope has run over the wheels (for the view).
        inst.state.turn = Math.max(MIN_ROPE, d[0]) - inst.state.start[0];
    }
};

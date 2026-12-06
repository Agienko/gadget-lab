import {Bodies, Body, isDynamicBody, rad, Vector} from "../shared/physics.js";

export const RAMP_W = 200;
export const RAMP_H = 90;
const SEGMENTS = 12;

/**
 * Top edge of the ramp in local coordinates (spec point = middle of the bounding box),
 * for dir = 1 (low on the left, lip on the right). A curve that gets steeper towards the lip.
 */
export const rampCurve = (dir = 1) => {
    const pts = [];
    for (let i = 0; i <= SEGMENTS; i++) {
        const t = i / SEGMENTS;
        const x = -RAMP_W / 2 + t * RAMP_W;
        const y = RAMP_H / 2 - 1 - (RAMP_H - 1) * t * t;
        pts.push({x: x * dir, y});
    }
    return dir > 0 ? pts : pts.reverse();
};

/**
 * A curved kicker: whatever runs up it towards the lip gets a push to at least
 * `power` speed, so it flies off the lip into the air (plain physics would
 * lose most of the speed on the way up).
 */
export default {
    type: 'ramp',
    tags: ['ramp', 'static'],
    editor: {palette: [{}, {params: {dir: -1}}], options: [{key: 'dir', values: [1, -1]}]},
    dynamic: false,
    rotatable: true,
    defaults: {dir: 1, power: 15},
    size: () => ({w: RAMP_W, h: RAMP_H}),
    create: spec => {
        const {x, y} = spec;
        const bottom = RAMP_H / 2;
        const curve = rampCurve(spec.params.dir);
        // Convex slices under the curve, joined into one static compound body.
        const parts = [];
        for (let i = 0; i < curve.length - 1; i++) {
            const a = curve[i], b = curve[i + 1];
            const verts = [{x: a.x, y: a.y}, {x: b.x, y: b.y}, {x: b.x, y: bottom}, {x: a.x, y: bottom}];
            const part = Bodies.fromVertices(0, 0, [verts], {isStatic: true});
            // fromVertices centres the shape on its centroid: move it back to its place.
            const c = centroid(verts);
            Body.setPosition(part, {x: x + c.x, y: y + c.y});
            parts.push(part);
        }
        const body = Body.create({parts, isStatic: true, friction: 0.05, frictionStatic: 0.2});
        const a = rad(spec.angle ?? 0);
        if (a) Body.rotate(body, a, {x, y});
        return {body, bodies: [body], state: {riders: new Set(), boosts: 0}};
    },
    collide: (inst, own, other) => {
        if (isDynamicBody(other)) inst.state.riders.add(other.parent);
    },
    after: inst => {
        const {riders} = inst.state;
        if (!riders.size) return;
        const a = rad(inst.spec.angle ?? 0);
        const forward = {x: Math.cos(a) * inst.spec.params.dir, y: Math.sin(a) * inst.spec.params.dir};
        for (const body of riders) {
            const v = Body.getVelocity(body);
            const speed = Vector.magnitude(v);
            // Only things already rolling towards the lip; coming down the other way: no push.
            if (speed < 0.3 || Vector.dot(v, forward) < 0.5 * speed) continue;
            if (speed < inst.spec.params.power) {
                Body.setVelocity(body, Vector.mult(v, inst.spec.params.power / speed));
                inst.state.boosts++;
            }
        }
        riders.clear();
    }
};

/** Area centroid of a polygon (what Matter centres a body on). */
const centroid = verts => {
    let area = 0, cx = 0, cy = 0;
    for (let i = 0; i < verts.length; i++) {
        const p = verts[i], q = verts[(i + 1) % verts.length];
        const cross = p.x * q.y - q.x * p.y;
        area += cross;
        cx += (p.x + q.x) * cross;
        cy += (p.y + q.y) * cross;
    }
    area /= 2;
    return {x: cx / (6 * area), y: cy / (6 * area)};
};

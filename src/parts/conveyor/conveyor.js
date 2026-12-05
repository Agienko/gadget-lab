import {Body, dirOf, isDynamicBody, rad, rect, Vector} from "../shared/physics.js";

/** A running belt drives what it carries itself, so it has no friction; a stopped one holds things. */
const beltFriction = inst => {
    inst.body.friction = inst.state.on ? 0 : 0.6;
    inst.body.frictionStatic = inst.state.on ? 0 : 0.8;
};

export default {
    type: 'conveyor',
    tags: ['conveyor', 'static', 'powered'],
    dynamic: false,
    rotatable: true,
    defaults: {on: true, dir: 1, speed: 5},
    size: () => ({w: 320, h: 34}),
    create: spec => {
        const body = rect(spec.x, spec.y, 320, 34, {
            isStatic: true, angle: rad(spec.angle ?? 0), chamfer: {radius: 16}
        });
        const inst = {body, bodies: [body], state: {on: spec.params.on, touching: new Map()}};
        beltFriction(inst);
        return inst;
    },
    toggle: inst => {
        inst.state.on = !inst.state.on;
        beltFriction(inst);
    },
    collide: (inst, own, other, pair) => {
        if (isDynamicBody(other)) inst.state.touching.set(other.parent, pair.collision.normal);
    },
    after: inst => {
        const {touching} = inst.state;
        if (inst.state.on) {
            const d = Vector.mult(dirOf(inst.spec), inst.spec.params.dir);
            const target = inst.spec.params.speed;
            const beltAngle = inst.body.angle;
            for (const [body, normal] of touching) {
                // Carry the body along the surface it touches: on the flat top that is the belt
                // direction, on the rounded ends it lifts the body over the edge.
                let t = {x: -normal.y, y: normal.x};
                if (Vector.dot(t, d) < 0) t = Vector.neg(t);
                const v = Body.getVelocity(body);
                const vt = Vector.dot(v, t);
                Body.setVelocity(body, Vector.add(v, Vector.mult(t, (target - vt) * 0.25)));
                // A belt moves what lies on it without spinning it: damp the spin and keep
                // boxes that lie almost flat level with the belt.
                let w = body.angularVelocity * 0.2;
                if (!body.circleRadius) {
                    const q = Math.PI / 2, rel = body.angle - beltAngle;
                    const err = rel - Math.round(rel / q) * q;
                    if (Math.abs(err) < 0.35) w -= err * 0.05;
                }
                Body.setAngularVelocity(body, w);
            }
        }
        touching.clear();
    }
};

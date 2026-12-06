import {Body, isDynamicBody, rad, rect, Vector} from "../shared/physics.js";
import {MOTOR_OMEGA} from "../../sim/drive.js";

export const PADDLE_R = 80, PADDLE_W = 16;
const MAX_PUSH = 16;
/** Speed a paddle gives per px from the axle when the wheel turns at motor speed. */
const PUSH = 0.464 / MOTOR_OMEGA;

/**
 * A paddle wheel on a fixed axle. It does not turn by itself: put a belt from a
 * motor or a gear on its axle. Turning, its paddles bat away whatever they hit.
 */
export default {
    type: 'paddleWheel',
    tags: ['paddleWheel', 'static'],
    dynamic: false,
    rotatable: true,
    defaults: {},
    size: () => ({w: PADDLE_R * 2, h: PADDLE_R * 2}),
    drive: {
        axles: () => [{x: 0, y: 0}]
    },
    create: spec => {
        const a = rad(spec.angle ?? 0);
        const arm = angle => rect(spec.x, spec.y, PADDLE_R * 2, PADDLE_W, {angle, chamfer: {radius: 6}});
        const body = Body.create({parts: [arm(0), arm(Math.PI / 2)], isStatic: true, friction: 0.4});
        Body.setAngle(body, a);
        return {body, bodies: [body]};
    },
    step: inst => {
        if (inst.state.omega) Body.setAngle(inst.body, rad(inst.spec.angle ?? 0) + inst.state.turn);
    },
    collide: (inst, own, other) => {
        const {omega} = inst.state;
        if (!omega || !isDynamicBody(other)) return;
        const body = other.parent;
        const rel = Vector.sub(body.position, inst.body.position);
        const dist = Vector.magnitude(rel);
        if (dist < 1) return;
        const n = Vector.div(rel, dist);
        const t = Vector.mult({x: -n.y, y: n.x}, Math.sign(omega));
        const push = Math.min(MAX_PUSH, Math.abs(omega) * PUSH * dist);
        const v = Body.getVelocity(body);
        const along = Vector.dot(v, t);
        if (along >= push) return;
        Body.setVelocity(body, Vector.add(v, Vector.add(Vector.mult(t, push - along), Vector.mult(n, push * 0.2))));
    }
};

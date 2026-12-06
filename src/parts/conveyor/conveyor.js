import {Body, dirOf, isDynamicBody, rad, rect, Vector} from "../shared/physics.js";
import {MOTOR_OMEGA} from "../../sim/drive.js";

/** A running belt drives what it carries itself, so it has no friction; a stopped one holds things. */
const beltFriction = inst => {
    inst.body.friction = inst.state.on ? 0 : 0.6;
    inst.body.frictionStatic = inst.state.on ? 0 : 0.8;
};

/** Roller axles (local x) where a drive belt can sit. */
export const ROLLER_X = 143;
/** Belt speed of a driven conveyor when its roller turns at motor speed, and its limits. */
const DRIVE_SPEED = 5.1, MIN_SPEED = 2, MAX_SPEED = 12;

/**
 * A conveyor belt. By itself it runs (on/dir/speed, a linked button switches it).
 * With driven: true it has no motor of its own: it runs only while a belt or gear
 * train turns its rollers (src/sim/drive.js); direction and speed come from them.
 */
export default {
    type: 'conveyor',
    tags: ['conveyor', 'static', 'powered'],
    editor: {
        palette: [{}, {params: {driven: true}}],
        options: [
            {key: 'driven', values: [true, false], wide: true, colors: {true: 'orange', false: 'primary'}},
            {key: 'dir', values: [1, -1], when: p => !p.driven},
            {key: 'on', values: [true, false], colors: {true: 'green', false: 'grey'}, when: p => !p.driven}
        ]
    },
    dynamic: false,
    rotatable: true,
    defaults: {on: true, dir: 1, speed: 5, driven: false},
    size: () => ({w: 320, h: 34}),
    drive: {
        axles: p => (p.driven ? [{x: -ROLLER_X, y: 0}, {x: ROLLER_X, y: 0}] : []),
        spin: (inst, omega) => {
            if (!inst.spec.params.driven) return;
            inst.state.on = omega !== 0;
            inst.state.dir = Math.sign(omega) || inst.state.dir;
            inst.state.speed = Math.min(MAX_SPEED, Math.max(MIN_SPEED, Math.abs(omega) / MOTOR_OMEGA * DRIVE_SPEED));
            beltFriction(inst);
        }
    },
    create: spec => {
        const body = rect(spec.x, spec.y, 320, 34, {
            isStatic: true, angle: rad(spec.angle ?? 0), chamfer: {radius: 16}
        });
        const {on, dir, speed, driven} = spec.params;
        const inst = {body, bodies: [body], state: {on: on && !driven, dir, speed, touching: new Map()}};
        beltFriction(inst);
        return inst;
    },
    toggle: inst => {
        if (inst.spec.params.driven) return;
        inst.state.on = !inst.state.on;
        beltFriction(inst);
    },
    collide: (inst, own, other, pair) => {
        if (isDynamicBody(other)) inst.state.touching.set(other.parent, pair.collision.normal);
    },
    after: inst => {
        const {touching} = inst.state;
        if (inst.state.on) {
            const d = Vector.mult(dirOf(inst.spec), inst.state.dir);
            const target = inst.state.speed;
            const beltAngle = inst.body.angle;
            for (const [body, normal] of touching) {
                // Carry the body along the surface it touches: on the flat top that is the belt
                // direction, on the rounded ends it lifts the body over the edge.
                let t = {x: -normal.y, y: normal.x};
                if (Vector.dot(t, d) < 0) t = Vector.neg(t);
                const v = Body.getVelocity(body);
                const vt = Vector.dot(v, t);
                Body.setVelocity(body, Vector.add(v, Vector.mult(t, (target - vt) * 0.25)));
                // A belt moves what lies on it without spinning it. A ball's spin is damped;
                // a box is turned onto its nearest side, so it never rides along on a corner.
                let w;
                if (body.circleRadius) w = body.angularVelocity * 0.2;
                else {
                    const q = Math.PI / 2, rel = body.angle - beltAngle;
                    const err = rel - Math.round(rel / q) * q;
                    w = body.angularVelocity * 0.85 - err * 0.02;
                }
                Body.setAngularVelocity(body, w);
            }
        }
        touching.clear();
    }
};

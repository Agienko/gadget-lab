import {Body, rad, rect, Vector} from "../shared/physics.js";

const DOMINO_ASSIST = 0.04;

/** A standing domino hit from the side starts tipping away from the hit instead of sliding. */
const dominoKick = (b, hitter, start) => {
    if (Math.abs(b.angle - start) > 0.1) return;
    const side = Vector.dot(Vector.sub(b.position, hitter.position), {x: Math.cos(b.angle), y: Math.sin(b.angle)});
    Body.setAngularVelocity(b, b.angularVelocity + Math.sign(side) * 0.012);
};

export default {
    type: 'domino',
    tags: ['domino', 'dynamic'],
    sounds: {impact: 'knock'},
    dynamic: true,
    rotatable: true,
    defaults: {},
    size: () => ({w: 24, h: 110}),
    create: spec => {
        const body = rect(spec.x, spec.y, 24, 110, {
            angle: rad(spec.angle ?? 0), density: 0.002, friction: 0.8, frictionStatic: 1.2, restitution: 0.02
        });
        // A domino waits in place until something moving touches it, so a
        // tilted or hanging domino cannot fall onto a button by itself.
        // It stays a normal dynamic body (a hit transfers momentum); while
        // waiting it is just put back to its pose before every step.
        const pose = {position: {x: spec.x, y: spec.y}, angle: rad(spec.angle ?? 0)};
        return {body, bodies: [body], state: {start: pose.angle, pose, frozen: true, wakeBy: null}};
    },
    step: inst => {
        const b = inst.body;
        const {state} = inst;
        if (state.frozen) {
            Body.setPosition(b, state.pose.position);
            Body.setAngle(b, state.pose.angle);
            Body.setVelocity(b, {x: 0, y: 0});
            Body.setAngularVelocity(b, 0);
            return;
        }
        // Gameplay assist: once knocked over a little, a domino keeps falling
        // (pure Matter dominoes tend to lean on each other and stall).
        const tilt = Math.atan2(Math.sin(b.angle - inst.state.start), Math.cos(b.angle - inst.state.start));
        const abs = Math.abs(tilt);
        if (abs > 0.1 && abs < 1.4) b.torque += Math.sign(tilt) * b.mass * DOMINO_ASSIST;
    },
    collide: (inst, own, other, pair, sim, phase) => {
        if (phase !== 'start' || other.isStatic || other.isSensor) return;
        const hitter = other.parent;
        if (inst.state.frozen) {
            // Another waiting domino does not count as a push.
            if (hitter.plugin.inst?.state.frozen) return;
            inst.state.wakeBy ??= hitter;
            return;
        }
        dominoKick(inst.body, hitter, inst.state.start);
    },
    // Wake up after the physics step that had the hit.
    after: inst => {
        const {state} = inst;
        if (!state.frozen || !state.wakeBy) return;
        state.frozen = false;
        dominoKick(inst.body, state.wakeBy, state.start);
        state.wakeBy = null;
    }
};

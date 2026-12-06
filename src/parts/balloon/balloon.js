import {GRAVITY_SCALE} from "../../constants/constants.js";
import {Bodies, Body} from "../shared/physics.js";
import {flameAt} from "../shared/fire.js";

export default {
    type: 'balloon',
    tags: ['balloon', 'dynamic'],
    dynamic: true,
    rotatable: false,
    defaults: {},
    size: () => ({w: 76, h: 90}),
    // The knot under the balloon: tie a rope here and the balloon lifts what hangs on it.
    tiePoints: spec => [{x: spec.x, y: spec.y + 44}],
    create: spec => {
        const body = Bodies.circle(spec.x, spec.y, 38, {
            density: 0.0004, frictionAir: 0.015, restitution: 0.3, friction: 0.02
        });
        return {body, bodies: [body], state: {popped: false}};
    },
    step: (inst, sim) => {
        if (inst.state.popped) return;
        const b = inst.body;
        // Fire pops a balloon.
        if (flameAt(sim, b.position, 34, inst)) {
            inst.state.popped = true;
            sim.emit('pop', {inst});
            sim.removeInstance(inst);
            return;
        }
        Body.applyForce(b, b.position, {x: 0, y: -b.mass * GRAVITY_SCALE * 1.8});
    },
    after: (inst, sim) => {
        if (!inst.state.popped && inst.body.position.y < -300) sim.removeInstance(inst);
    }
};

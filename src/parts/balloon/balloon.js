import {GRAVITY_SCALE} from "../../constants/constants.js";
import {Bodies, Body} from "../shared/physics.js";

export default {
    type: 'balloon',
    tags: ['balloon', 'dynamic'],
    dynamic: true,
    rotatable: false,
    defaults: {},
    size: () => ({w: 76, h: 90}),
    create: spec => {
        const body = Bodies.circle(spec.x, spec.y, 38, {
            density: 0.0004, frictionAir: 0.015, restitution: 0.3, friction: 0.02
        });
        return {body, bodies: [body], state: {popped: false}};
    },
    step: (inst) => {
        if (inst.state.popped) return;
        const b = inst.body;
        Body.applyForce(b, b.position, {x: 0, y: -b.mass * GRAVITY_SCALE * 1.8});
    },
    after: (inst, sim) => {
        if (!inst.state.popped && inst.body.position.y < -300) sim.removeInstance(inst);
    }
};

import {rad, rect} from "../shared/physics.js";

export default {
    type: 'crate',
    tags: ['crate', 'dynamic'],
    sounds: {impact: 'knock'},
    dynamic: true,
    rotatable: true,
    defaults: {},
    size: () => ({w: 80, h: 80}),
    create: spec => {
        const body = rect(spec.x, spec.y, 80, 80, {
            angle: rad(spec.angle ?? 0), density: 0.0014, friction: 0.5, restitution: 0.05, chamfer: {radius: 6}
        });
        return {body, bodies: [body]};
    }
};

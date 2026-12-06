import {rect} from "../shared/physics.js";

/**
 * "Гачок": a small wall anchor. It does nothing by itself — a rope tied to it
 * (def.tiePoints) hangs a balloon, a bucket or any load from a fixed point.
 */
export default {
    type: 'hook',
    tags: ['hook', 'static'],
    dynamic: false,
    rotatable: false,
    defaults: {},
    size: () => ({w: 44, h: 44}),
    tiePoints: spec => [{x: spec.x, y: spec.y + 2}],
    create: spec => {
        const body = rect(spec.x, spec.y - 16, 44, 12, {isStatic: true, friction: 0.4});
        return {body, bodies: [body], state: {}};
    }
};

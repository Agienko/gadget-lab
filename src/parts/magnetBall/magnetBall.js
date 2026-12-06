import {Bodies} from "../shared/physics.js";

export const MAGNET_BALL_R = 28;

/**
 * "Магнітна кулька": a small magnet shaped as a ball, painted in the colour of
 * the pole it shows: N red, S blue. A magnet's face of the same colour pushes it
 * away, of the other colour pulls it (see barMagnet.js). An electromagnet pulls it too.
 */
export default {
    type: 'magnetBall',
    tags: ['ball', 'dynamic', 'magnetic'],
    editor: {palette: [{params: {pole: 'N'}}, {params: {pole: 'S'}}], options: [{key: 'pole', values: ['N', 'S'], colors: {N: 'red', S: 'blue'}}]},
    dynamic: true,
    rotatable: false,
    defaults: {pole: 'N'},
    size: () => ({w: MAGNET_BALL_R * 2, h: MAGNET_BALL_R * 2}),
    tiePoints: spec => [{x: spec.x, y: spec.y - MAGNET_BALL_R}],
    create: spec => {
        const body = Bodies.circle(spec.x, spec.y, MAGNET_BALL_R, {
            density: 0.003, friction: 0.08, frictionStatic: 0.5, frictionAir: 0.004, restitution: 0.3
        });
        return {body, bodies: [body]};
    }
};

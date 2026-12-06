import {Bodies} from "../shared/physics.js";

/** Tooth height above and below the rim (the rim is where two gears touch). */
export const TOOTH = 6;

/**
 * A gear on a fixed axle. Gears whose teeth touch turn each other (the other one
 * spins the opposite way), it drives a toothed rack along, a belt can be put on its
 * axle. It only passes the turning on: to push things use a rack, a paddle wheel...
 * r: rim radius, 40 (small) or 70 (big); see src/sim/drive.js.
 */
export default {
    type: 'gear',
    tags: ['gear', 'static'],
    editor: {palette: [{params: {r: 40}}, {params: {r: 70}}], options: [{key: 'r', values: [40, 70]}]},
    dynamic: false,
    rotatable: false,
    defaults: {r: 40},
    size: p => ({w: (p.r + TOOTH) * 2, h: (p.r + TOOTH) * 2}),
    drive: {
        axles: p => [{x: 0, y: 0, r: p.r}]
    },
    create: spec => {
        const body = Bodies.circle(spec.x, spec.y, spec.params.r - 4, {isStatic: true, friction: 0.5});
        return {body, bodies: [body]};
    }
};

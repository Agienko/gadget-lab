import {Bodies, Constraint} from "../shared/physics.js";

export const PULLEY_RADIUS = 36;

/** A wheel spinning freely on a fixed axle: things roll over it and set it turning. */
export default {
    type: 'pulley',
    tags: ['pulley'],
    dynamic: true,
    rotatable: false,
    defaults: {},
    size: () => ({w: PULLEY_RADIUS * 2, h: PULLEY_RADIUS * 2}),
    create: spec => {
        const wheel = Bodies.circle(spec.x, spec.y, PULLEY_RADIUS, {
            density: 0.001, friction: 0.9, frictionStatic: 1, frictionAir: 0.002, restitution: 0.1
        });
        const axle = Constraint.create({
            pointA: {x: spec.x, y: spec.y}, bodyB: wheel, pointB: {x: 0, y: 0}, length: 0, stiffness: 1
        });
        return {body: wheel, bodies: [wheel], constraints: [axle]};
    }
};

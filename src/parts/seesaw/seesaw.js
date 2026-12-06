import {Bodies, Body, Constraint, rad, rect} from "../shared/physics.js";

/** How far the plank may tilt each way. */
export const SEESAW_LIMIT = rad(22);

export default {
    type: 'seesaw',
    tags: ['seesaw'],
    editor: {options: [{key: 'tilt', values: [-1, 0, 1]}]},
    dynamic: true,
    rotatable: false,
    defaults: {tilt: -1}, // -1: left end down, 1: right end down, 0: level
    size: () => ({w: 380, h: 100}),
    create: spec => {
        const group = Body.nextGroup(true);
        const plank = rect(spec.x, spec.y, 380, 20, {
            angle: spec.params.tilt * SEESAW_LIMIT,
            density: 0.002, friction: 0.6, chamfer: {radius: 6}, collisionFilter: {group}
        });
        const base = Bodies.polygon(spec.x, spec.y + 62, 3, 50, {
            isStatic: true, angle: Math.PI / 2, collisionFilter: {group}
        });
        const pivot = Constraint.create({
            pointA: {x: spec.x, y: spec.y}, bodyB: plank, pointB: {x: 0, y: 0}, length: 0, stiffness: 1
        });
        return {body: plank, bodies: [plank, base], constraints: [pivot]};
    },
    step: inst => {
        const b = inst.body;
        const limit = SEESAW_LIMIT;
        if (Math.abs(b.angle) > limit) {
            Body.setAngle(b, Math.sign(b.angle) * limit);
            Body.setAngularVelocity(b, 0);
        }
    }
};

import {Bodies, Body, Constraint, isDynamicBody, rad, rect, Vector} from "../shared/physics.js";
import {MOTOR_OMEGA} from "../../sim/drive.js";

export const MOTOR_W = 90;
export const WHEEL_R = 28;
/** Local offsets (angle = 0): the wheel sits on top of the housing. */
export const WHEEL_Y = -30;
export const HOUSING_Y = 29, HOUSING_H = 54;
/** Contacts: the two bottom corners of the housing. */
export const MOTOR_PAD_X = 38, MOTOR_PAD_Y = HOUSING_Y + HOUSING_H / 2;

const wheelPoint = spec => {
    const a = rad(spec.angle ?? 0);
    return {x: spec.x - Math.sin(a) * WHEEL_Y, y: spec.y + Math.cos(a) * WHEEL_Y};
};

/** Rim speed of the spinning wheel (px per 1/60 s) and how much of it goes outwards when throwing. */
const RIM_SPEED = 13;
const LIFT = 0.7;

/**
 * An electric motor: while it has current its rubber wheel spins and throws
 * whatever touches it along the rim (and a bit outwards).
 * dir 1 spins clockwise, -1 counter-clockwise.
 * A belt put on its axle passes the turning on through a gearbox, slower (MOTOR_OMEGA,
 * src/sim/drive.js); it has no teeth, so it does not turn gears directly. A jammed train stops it.
 */
export default {
    type: 'motor',
    tags: ['motor', 'static', 'electric'],
    sounds: {power: 'zap'},
    editor: {options: [{key: 'dir', values: [1, -1]}]},
    dynamic: false,
    rotatable: true,
    defaults: {dir: 1},
    size: () => ({w: MOTOR_W, h: 116}),
    electric: {
        load: true,
        contacts: () => [{a: {x: -MOTOR_PAD_X, y: MOTOR_PAD_Y}, pole: 0}, {a: {x: MOTOR_PAD_X, y: MOTOR_PAD_Y}, pole: 1}]
    },
    drive: {
        axles: () => [{x: 0, y: WHEEL_Y}],
        // A motor fed by a generator it turns itself would run for ever: it does not drive then.
        source: inst => (inst.state.powered && !inst.state.selfFed ? inst.spec.params.dir * MOTOR_OMEGA : 0)
    },
    create: spec => {
        const a = rad(spec.angle ?? 0);
        const housing = rect(spec.x - Math.sin(a) * HOUSING_Y, spec.y + Math.cos(a) * HOUSING_Y, MOTOR_W, HOUSING_H,
            {isStatic: true, angle: a, chamfer: {radius: 8}});
        const center = wheelPoint(spec);
        const wheel = Bodies.circle(center.x, center.y, WHEEL_R, {
            density: 0.002, friction: 1, frictionStatic: 2, frictionAir: 0.03, restitution: 0.2
        });
        Body.setAngle(wheel, a);
        const axle = Constraint.create({pointA: center, bodyB: wheel, pointB: {x: 0, y: 0}, length: 0, stiffness: 1});
        return {body: housing, bodies: [housing, wheel], constraints: [axle], state: {wheel}};
    },
    step: inst => {
        const {wheel, powered, jammed} = inst.state;
        // A jammed gear train holds the motor still.
        if (jammed) Body.setAngularVelocity(wheel, 0);
        else if (powered) Body.setAngularVelocity(wheel, inst.spec.params.dir * RIM_SPEED / WHEEL_R);
    },
    collide: (inst, own, other) => {
        const {wheel, powered, jammed} = inst.state;
        if (!powered || jammed || own !== wheel || !isDynamicBody(other)) return;
        const body = other.parent;
        const n = Vector.normalise(Vector.sub(body.position, wheel.position));
        const t = Vector.mult({x: -n.y, y: n.x}, inst.spec.params.dir);
        const v = Body.getVelocity(body);
        const along = Vector.dot(v, t), out = Vector.dot(v, n);
        if (along >= RIM_SPEED && out >= RIM_SPEED * LIFT) return;
        Body.setVelocity(body, Vector.add(
            Vector.mult(t, Math.max(along, RIM_SPEED)),
            Vector.mult(n, Math.max(out, RIM_SPEED * LIFT))));
    }
};

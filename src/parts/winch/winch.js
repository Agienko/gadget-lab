import {Body, Constraint, rect, Vector} from "../shared/physics.js";
import {MOTOR_OMEGA, STEP_TURN} from "../../sim/drive.js";

export const DRUM_R = 22;
export const PAN_W = 130, PAN_FLOOR_H = 14, PAN_LIP_H = 30;
/** The rope is tied this far above the pan floor (a little bridle). */
export const BRIDLE = 50;
export const MIN_ROPE = 40;
/** Drum sits this far below the top of the part's box. */
const TOP = 34;
/** Rope wound per 1/60 s when the drum turns at motor speed. */
const WIND = 2.79 / MOTOR_OMEGA;

const sizeOf = p => ({w: PAN_W + 20, h: TOP + DRUM_R + p.len + BRIDLE + PAN_FLOOR_H});

/** Layout in the part's frame: drum centre and the pan floor as placed. */
export const winchLocal = p => {
    const top = -sizeOf(p).h / 2;
    const drum = {x: 0, y: top + TOP};
    return {drum, pan: {x: 0, y: drum.y + DRUM_R + p.len + BRIDLE}};
};

const makePan = (x, y) => {
    const opts = {friction: 0.8, chamfer: {radius: 4}};
    const floor = rect(x, y, PAN_W, PAN_FLOOR_H, opts);
    const lipL = rect(x - PAN_W / 2 + 5, y - PAN_LIP_H / 2, 10, PAN_LIP_H, opts);
    const lipR = rect(x + PAN_W / 2 - 5, y - PAN_LIP_H / 2, 10, PAN_LIP_H, opts);
    const pan = Body.create({parts: [floor, lipL, lipR], friction: 0.8, frictionAir: 0.05});
    Body.setDensity(pan, 0.004);
    return pan;
};

/**
 * "Лебідка": a drum on a bracket with a rope down to a pan. Turned clockwise
 * (by a belt or a gear train from a motor) it winds the rope and lifts the pan
 * with whatever lies in it; turned the other way it lets the pan back down,
 * never lower than where it started. len: rope length at the start.
 */
export default {
    type: 'winch',
    tags: ['winch'],
    editor: {inventory: false},
    dynamic: true,
    rotatable: false,
    resizable: ['len'],
    defaults: {len: 300},
    size: sizeOf,
    drive: {
        axles: p => [winchLocal(p).drum]
    },
    create: spec => {
        const lay = winchLocal(spec.params);
        const drum = {x: spec.x + lay.drum.x, y: spec.y + lay.drum.y};
        const bracket = rect(drum.x, drum.y - DRUM_R - 6, 80, 14, {isStatic: true, chamfer: {radius: 5}});
        const pan = makePan(spec.x + lay.pan.x, spec.y + lay.pan.y);
        const top = {x: drum.x, y: drum.y + DRUM_R};
        // The pan's centre of mass is a little above its floor (the lips).
        const floorOff = spec.y + lay.pan.y - pan.position.y;
        const rope = Constraint.create({
            pointA: top, bodyB: pan, pointB: {x: 0, y: floorOff - BRIDLE},
            length: spec.params.len, stiffness: 1, damping: 0.1
        });
        return {body: bracket, bodies: [bracket, pan], constraints: [rope], state: {pan, rope, top, floorOff, rest: spec.params.len}};
    },
    step: inst => {
        const {rope, pan, top} = inst.state;
        const want = rope.length - inst.state.omega * STEP_TURN * WIND;
        rope.length = Math.max(MIN_ROPE, Math.min(inst.state.rest, want));
        // The pan hangs from a short bridle: keep it level and calm its swinging.
        Body.setAngularVelocity(pan, pan.angularVelocity * 0.8 - pan.angle * 0.08);
        const v = Body.getVelocity(pan);
        Body.setVelocity(pan, {x: v.x * 0.97 - (pan.position.x - top.x) * 0.002, y: v.y});
    }
};

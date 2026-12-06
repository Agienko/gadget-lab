import {Bodies, Body, rad, rect} from "../shared/physics.js";
import {MOTOR_OMEGA, STEP_TURN} from "../../sim/drive.js";

export const BRIDGE_H = 18;
/** How far up the raised bridge stands (radians from level). */
export const RAISED = rad(80);
/** Bridge angle change per 1/60 s when the pulley turns at motor speed. */
const LOWER = 0.0232 / MOTOR_OMEGA;

/** Hinge point in the part's frame: the left end (dir 1) or the right end (dir -1). */
export const hingeOf = p => ({x: -p.dir * p.len / 2, y: 0});

/** Plank centre and angle for a given lift (RAISED … 0) in the part's frame. */
const plankPose = (p, lift) => {
    const h = hingeOf(p);
    const a = -p.dir * lift;
    return {x: h.x + Math.cos(a) * p.dir * p.len / 2, y: h.y + Math.sin(a) * p.dir * p.len / 2, angle: a};
};

/**
 * "Підйомний міст": a plank standing up on a hinge with a pulley. While the
 * pulley turns (either way) the bridge comes down until it lies level, and stays
 * so. dir 1: hinge on the left, -1: on the right. The part's position is the middle
 * of the lowered bridge.
 */
export default {
    type: 'drawbridge',
    tags: ['drawbridge', 'static'],
    editor: {inventory: false, palette: [{}, {params: {dir: -1}}], options: [{key: 'dir', values: [1, -1]}]},
    dynamic: false,
    rotatable: false,
    resizable: ['len'],
    defaults: {len: 260, dir: 1},
    size: p => ({w: p.len + 40, h: 50}),
    drive: {
        axles: p => [hingeOf(p)]
    },
    create: spec => {
        const p = spec.params;
        const pose = plankPose(p, RAISED);
        const plank = rect(spec.x + pose.x, spec.y + pose.y, p.len, BRIDGE_H, {isStatic: true, angle: pose.angle, friction: 0.5, chamfer: {radius: 6}});
        const h = hingeOf(p);
        const post = Bodies.circle(spec.x + h.x, spec.y + h.y + 26, 16, {isStatic: true});
        return {body: plank, bodies: [plank, post], state: {plank, lift: RAISED}};
    },
    step: inst => {
        const {omega, plank} = inst.state;
        if (!omega || inst.state.lift <= 0) return;
        inst.state.lift = Math.max(0, inst.state.lift - Math.abs(omega) * STEP_TURN * LOWER);
        const pose = plankPose(inst.spec.params, inst.state.lift);
        Body.setPosition(plank, {x: inst.spec.x + pose.x, y: inst.spec.y + pose.y});
        Body.setAngle(plank, pose.angle);
    }
};

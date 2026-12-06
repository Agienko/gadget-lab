import {Body, isDynamicBody, rad, rect, Vector} from "../shared/physics.js";
import {STEP_TURN} from "../../sim/drive.js";

/** Teeth stand up from the bar: tips at y −16, roots at −4, a gear's rim rolls on y PITCH_Y. */
export const RACK_H = 32, PITCH_Y = -10, TIP_Y = -16, ROOT_Y = -4;
/** The solid part (a bit below the tips, so a meshing gear does not overlap it). */
const TOP = -12, BOTTOM = RACK_H / 2;
/** How far from its ends the teeth reach. */
export const END = 12;

/**
 * "Зубчаста рейка": a toothed bar. A gear meshing with its teeth (its axle right
 * above the teeth, at the gear's radius) slides it along, one tooth per tooth;
 * the end of the bar pushes things in the way. It slides until it runs out of
 * teeth under the gear, then stops. ω of a rack is its speed along its length,
 * px per 1/60 s (see src/sim/drive.js). len: length.
 */
export default {
    type: 'rack',
    tags: ['rack', 'static'],
    dynamic: false,
    rotatable: true,
    resizable: ['len'],
    defaults: {len: 300},
    size: p => ({w: p.len, h: RACK_H}),
    drive: {
        rack: p => ({half: p.len / 2 - END, pitchY: PITCH_Y})
    },
    create: spec => {
        const a = rad(spec.angle);
        const body = rect(spec.x - Math.sin(a) * (TOP + BOTTOM) / 2, spec.y + Math.cos(a) * (TOP + BOTTOM) / 2,
            spec.params.len, BOTTOM - TOP, {isStatic: true, angle: a, friction: 0.4, chamfer: {radius: 4}});
        return {body, bodies: [body], state: {d: 0, range: null, start: {...body.position}}};
    },
    step: inst => {
        const {omega, range, start} = inst.state;
        if (!omega || !range) return;
        const d = Math.max(range[0], Math.min(range[1], inst.state.d + omega * STEP_TURN));
        inst.state.moving = d !== inst.state.d;
        if (!inst.state.moving) return;
        inst.state.d = d;
        const a = rad(inst.spec.angle);
        Body.setPosition(inst.body, {x: start.x + Math.cos(a) * d, y: start.y + Math.sin(a) * d});
    },
    collide: (inst, own, other) => {
        const {omega, moving} = inst.state;
        if (!omega || !moving || !isDynamicBody(other)) return;
        const a = rad(inst.spec.angle);
        const dir = Vector.mult({x: Math.cos(a), y: Math.sin(a)}, Math.sign(omega));
        const body = other.parent;
        const v = Body.getVelocity(body);
        const along = Vector.dot(v, dir);
        const speed = Math.abs(omega);
        if (along < speed) Body.setVelocity(body, Vector.add(v, Vector.mult(dir, speed - along)));
    }
};

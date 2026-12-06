import {Body, rect} from "../shared/physics.js";
import {MOTOR_OMEGA, STEP_TURN} from "../../sim/drive.js";

export const GATE_W = 30, BEAM_H = 20;
/** Door rise per 1/60 s when the pulley turns at motor speed. */
const LIFT = 1.86 / MOTOR_OMEGA;
/** How much of the door stays below the beam when fully open. */
const KEEP = 16;

/**
 * "Ворота": a door hanging under a beam with a pulley. While the pulley turns
 * (either way) the door slides up and the way opens; it stays open.
 * h: door height. The part's position is the middle of the closed door.
 */
export default {
    type: 'gate',
    tags: ['gate', 'static'],
    editor: {inventory: false},
    dynamic: false,
    rotatable: false,
    resizable: ['h'],
    defaults: {h: 180},
    size: p => ({w: 70, h: p.h + BEAM_H * 2}),
    drive: {
        axles: p => [{x: 0, y: -p.h / 2 - BEAM_H / 2}]
    },
    create: spec => {
        const {h} = spec.params;
        const door = rect(spec.x, spec.y, GATE_W, h, {isStatic: true, friction: 0.4, chamfer: {radius: 4}});
        const beam = rect(spec.x, spec.y - h / 2 - BEAM_H / 2, 70, BEAM_H, {isStatic: true, chamfer: {radius: 6}});
        return {body: door, bodies: [door, beam], state: {door, open: 0}};
    },
    step: inst => {
        const {omega, door} = inst.state;
        if (!omega) return;
        const max = inst.spec.params.h - KEEP;
        const open = Math.min(max, inst.state.open + Math.abs(omega) * STEP_TURN * LIFT);
        if (open === inst.state.open) return;
        inst.state.open = open;
        Body.setPosition(door, {x: inst.spec.x, y: inst.spec.y - open});
    }
};

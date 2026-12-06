import {Bodies, rect} from "../shared/physics.js";
import {flameAt} from "../shared/fire.js";
import {MOTOR_OMEGA} from "../../sim/drive.js";
import {FLAME_R, FLAME_Y} from "../candle/candle.js";

/** Layout in the part's frame (it does not rotate): boiler on two legs, flywheel on the right. */
export const BOILER = {x: -30, y: -50, w: 150, h: 64};
export const LEGS = [-95, 35];
export const LEG_W = 14;
export const WHEEL = {x: 75, y: -30, r: 34};
/** A flame here (between the legs, under the boiler) heats the water. */
export const FIREBOX = {x: -30, y: -4};
const FIRE_REACH = 30;
/** Heat (in steps of fire) the water needs to boil and turn the wheel; it stops below COOL. */
export const BOIL = 150, COOL = 60, HEAT_MAX = 300;

/**
 * "Паровий двигун": a flame under the boiler heats the water until it boils;
 * the steam pushes a piston that turns the flywheel. Put a belt on the flywheel's
 * axle to drive other parts (like a motor, but it runs on fire, not current).
 * Without the flame it cools down and stops. dir: 1 turns clockwise, -1 the other way.
 */
export default {
    type: 'steamEngine',
    tags: ['steamEngine', 'static'],
    sounds: {start: 'steam'},
    editor: {options: [{key: 'dir', values: [1, -1]}]},
    dynamic: false,
    rotatable: false,
    defaults: {dir: 1},
    size: () => ({w: 220, h: 180}),
    drive: {
        axles: () => [{x: WHEEL.x, y: WHEEL.y}],
        source: inst => (inst.state.running ? inst.spec.params.dir * MOTOR_OMEGA : 0),
        // Build mode: it will run when a burning candle stands under the boiler.
        forecast: (spec, specs) => ({
            running: specs.some(s => s.type === 'candle' && s.params?.lit !== false &&
                Math.hypot(s.x - spec.x - FIREBOX.x, s.y + FLAME_Y - spec.y - FIREBOX.y) <= FLAME_R + FIRE_REACH)
        })
    },
    create: spec => {
        const {x, y} = spec;
        const boiler = rect(x + BOILER.x, y + BOILER.y, BOILER.w, BOILER.h, {isStatic: true, chamfer: {radius: 28}});
        const legs = LEGS.map(lx => rect(x + lx, y + 36, LEG_W, 108, {isStatic: true, chamfer: {radius: 4}}));
        const wheel = Bodies.circle(x + WHEEL.x, y + WHEEL.y, WHEEL.r, {isStatic: true, friction: 0.5});
        return {body: boiler, bodies: [boiler, ...legs, wheel], state: {heat: 0, running: false}};
    },
    step: (inst, sim) => {
        const s = inst.state;
        const fire = flameAt(sim, {x: inst.spec.x + FIREBOX.x, y: inst.spec.y + FIREBOX.y}, FIRE_REACH, inst);
        s.heat = Math.max(0, Math.min(HEAT_MAX, s.heat + (fire ? 1 : -1)));
        if (!s.running && s.heat >= BOIL) {
            s.running = true;
            sim.emit('steam', {inst});
        } else if (s.running && s.heat < COOL) {
            s.running = false;
        }
    }
};

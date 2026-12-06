import {placeStatic, rect} from "../shared/physics.js";
import {flameAt} from "../shared/fire.js";

export const CANDLE_W = 30, CANDLE_H = 70;
/** Wax top (local y) and the flame centre above the wick. */
export const WAX_TOP = 50 - CANDLE_H;
export const FLAME_Y = WAX_TOP - 18;
export const FLAME_R = 16;
/** A flame this far from the wick (beyond the flame's own radius) lights an unlit candle: two candles up to ~60 px apart pass the fire on. */
const WICK_REACH = 45;

/**
 * "Свічка": a burning candle. Its flame burns through a rope, lights a rocket's
 * fuse or another candle, pops a balloon and heats a steam engine's boiler.
 * lit: false — it waits until a flame touches its wick (or a linked button lights it).
 */
export default {
    type: 'candle',
    tags: ['candle', 'static', 'powered', 'fire'],
    sounds: {light: 'fire'},
    editor: {options: [{key: 'lit', values: [true, false], colors: {true: 'orange', false: 'grey'}}]},
    dynamic: false,
    rotatable: false,
    defaults: {lit: true},
    size: () => ({w: CANDLE_W + 10, h: 100}),
    /** A fuse cord goes on the wick (src/parts/fuse). */
    firePoints: spec => [{x: spec.x, y: spec.y + WAX_TOP - 6}],
    flames: inst => (inst.state.lit ? [{x: inst.spec.x, y: inst.spec.y + FLAME_Y, r: FLAME_R}] : []),
    create: spec => {
        const wax = rect(spec.x, spec.y + WAX_TOP + CANDLE_H / 2, CANDLE_W, CANDLE_H, {isStatic: true, chamfer: {radius: 4}});
        const dish = rect(spec.x, spec.y + 46, CANDLE_W + 10, 8, {isStatic: true, chamfer: {radius: 3}});
        return {body: wax, bodies: placeStatic([wax, dish], spec), state: {lit: spec.params.lit}};
    },
    toggle: (inst, sim) => {
        if (inst.state.lit) return;
        inst.state.lit = true;
        sim.emit('light', {inst});
    },
    step: (inst, sim) => {
        if (inst.state.lit) return;
        if (flameAt(sim, {x: inst.spec.x, y: inst.spec.y + WAX_TOP - 6}, WICK_REACH, inst)) {
            inst.state.lit = true;
            sim.emit('light', {inst});
        }
    }
};

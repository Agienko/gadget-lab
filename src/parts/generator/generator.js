import {Bodies, placeStatic, rect} from "../shared/physics.js";

export const GEN_W = 90, GEN_H = 60, GEN_Y = 25;
/** Axle with the belt pulley above the housing. */
export const AXLE_Y = -30;
/** Contacts at the bottom corners: + on the right, − on the left (like a battery). */
export const GEN_PAD_X = 38, GEN_PAD_Y = GEN_Y + GEN_H / 2;

/**
 * "Генератор" (dynamo): a motor the other way round. While a belt turns its axle
 * (from a steam engine, a motor...), magnets spin inside its coil and it gives
 * current like a battery: + on the right, − on the left. Standing still it gives nothing.
 */
export default {
    type: 'generator',
    tags: ['generator', 'static', 'electric'],
    sounds: {power: 'zap'},
    dynamic: false,
    rotatable: false,
    defaults: {},
    size: () => ({w: GEN_W + 10, h: 110}),
    electric: {
        source: {plus: 0, minus: 1, active: inst => inst.state.omega !== 0 && !inst.state.jammed},
        contacts: () => [{a: {x: GEN_PAD_X, y: GEN_PAD_Y}, pole: 0}, {a: {x: -GEN_PAD_X, y: GEN_PAD_Y}, pole: 1}]
    },
    drive: {
        axles: () => [{x: 0, y: AXLE_Y}]
    },
    create: spec => {
        const housing = rect(spec.x, spec.y + GEN_Y, GEN_W, GEN_H, {isStatic: true, chamfer: {radius: 10}});
        const hub = Bodies.circle(spec.x, spec.y + AXLE_Y, 16, {isStatic: true});
        return {body: housing, bodies: placeStatic([housing, hub], spec)};
    }
};

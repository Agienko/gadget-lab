import {isActiveBody, placeStatic, rect} from "../shared/physics.js";

export const PUSH_W = 100;
// Steps the contact stays closed after the last touch (no flicker while something rests on it).
const HOLD_STEPS = 3;

/** An electric button: current passes only while something presses it. */
export default {
    type: 'pushButton',
    tags: ['pushButton', 'static', 'electric'],
    dynamic: false,
    rotatable: true,
    defaults: {},
    size: () => ({w: PUSH_W + 12, h: 40}),
    electric: {
        contacts: () => [{a: {x: -PUSH_W / 2 - 6, y: 10}, pole: 0}, {a: {x: PUSH_W / 2 + 6, y: 10}, pole: 1}],
        closed: inst => inst.state.held > 0
    },
    create: spec => {
        const {x, y} = spec;
        const base = rect(x, y + 10, PUSH_W, 20, {isStatic: true, chamfer: {radius: 4}});
        const cap = rect(x, y - 6, 70, 12, {isStatic: true});
        const sensor = rect(x, y - 16, 80, 26, {isStatic: true, isSensor: true});
        sensor.plugin.role = 'sensor';
        return {body: base, bodies: placeStatic([base, cap, sensor], spec), state: {held: 0, presses: 0}};
    },
    collide: (inst, own, other) => {
        if (own.plugin.role !== 'sensor' || !isActiveBody(other)) return;
        if (!inst.state.held) inst.state.presses++;
        inst.state.held = HOLD_STEPS;
    },
    after: inst => {
        if (inst.state.held > 0) inst.state.held--;
    }
};

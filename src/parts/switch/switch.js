import {isActiveBody, placeStatic, rect} from "../shared/physics.js";

export const SWITCH_W = 100;
const COOLDOWN_STEPS = 60;

const flip = (inst, sim) => {
    inst.state.on = !inst.state.on;
    inst.state.cooldown = COOLDOWN_STEPS;
    inst.state.flips++;
    sim.emit('switch', {inst});
};

/**
 * A switch: clicks over every time something hits its lever (or a linked
 * button fires) and stays that way. Current passes only while it is on.
 */
export default {
    type: 'switch',
    tags: ['switch', 'static', 'electric', 'powered'],
    editor: {options: [{key: 'on', values: [true, false], colors: {true: 'green', false: 'grey'}}]},
    dynamic: false,
    rotatable: true,
    defaults: {on: false},
    size: () => ({w: SWITCH_W + 12, h: 50}),
    electric: {
        contacts: () => [{a: {x: -SWITCH_W / 2 - 6, y: 13}, pole: 0}, {a: {x: SWITCH_W / 2 + 6, y: 13}, pole: 1}],
        closed: inst => inst.state.on
    },
    create: spec => {
        const {x, y} = spec;
        const base = rect(x, y + 13, SWITCH_W, 24, {isStatic: true, chamfer: {radius: 6}});
        const sensor = rect(x, y - 10, 70, 30, {isStatic: true, isSensor: true});
        sensor.plugin.role = 'sensor';
        return {body: base, bodies: placeStatic([base, sensor], spec), state: {on: spec.params.on, cooldown: 0, flips: 0}};
    },
    collide: (inst, own, other, pair, sim, phase) => {
        if (phase !== 'start' || own.plugin.role !== 'sensor' || inst.state.cooldown > 0 || !isActiveBody(other)) return;
        flip(inst, sim);
    },
    toggle: (inst, sim) => flip(inst, sim),
    after: inst => {
        if (inst.state.cooldown > 0) inst.state.cooldown--;
    }
};

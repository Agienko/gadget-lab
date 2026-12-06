import {rect} from "../shared/physics.js";

/** How far a lamp that is on lights a solar panel. */
export const LAMP_LIGHT = 480;

export default {
    type: 'lamp',
    tags: ['lamp', 'static', 'powered'],
    editor: {inventory: false, options: [{key: 'on', values: [true, false], colors: {true: 'green', false: 'grey'}}, {key: 'goal', values: [true, false], colors: {true: 'green', false: 'grey'}}]},
    dynamic: false,
    rotatable: false,
    defaults: {on: false, goal: true},
    size: () => ({w: 60, h: 110}),
    light: inst => (inst.state.on ? {x: inst.spec.x, y: inst.spec.y - 46, range: LAMP_LIGHT} : null),
    create: spec => {
        const body = rect(spec.x, spec.y + 20, 50, 70, {isStatic: true, chamfer: {radius: 8}});
        return {body, bodies: [body], state: {on: spec.params.on}};
    },
    toggle: (inst, sim) => {
        inst.state.on = !inst.state.on;
        sim.emit('lamp', {inst});
    },
    goal: inst => inst.spec.params.goal ? inst.state.on : undefined
};

import {isActiveBody, placeStatic, rect} from "../shared/physics.js";

export default {
    type: 'button',
    tags: ['button', 'static'],
    editor: {inventory: false, options: [{key: 'goal', values: [true, false], colors: {true: 'green', false: 'grey'}}, {action: 'link', icon: 'link', color: 'orange'}]},
    dynamic: false,
    rotatable: true,
    defaults: {goal: false, links: []},
    size: () => ({w: 100, h: 40}),
    create: spec => {
        const {x, y} = spec;
        const base = rect(x, y + 10, 100, 20, {isStatic: true, chamfer: {radius: 4}});
        const cap = rect(x, y - 6, 70, 12, {isStatic: true});
        const sensor = rect(x, y - 16, 80, 26, {isStatic: true, isSensor: true});
        sensor.plugin.role = 'sensor';
        return {body: base, bodies: placeStatic([base, cap, sensor], spec), state: {pressed: false}};
    },
    collide: (inst, own, other, pair, sim, phase) => {
        if (inst.state.pressed || own.plugin.role !== 'sensor' || !isActiveBody(other)) return;
        inst.state.pressed = true;
        sim.emit('press', {inst});
        for (const id of inst.spec.params.links ?? []) sim.toggle(id);
    },
    goal: inst => inst.spec.params.goal ? inst.state.pressed : undefined
};

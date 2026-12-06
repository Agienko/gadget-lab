import {Bodies, isActiveBody} from "../shared/physics.js";

export default {
    type: 'star',
    tags: ['star', 'static'],
    editor: {inventory: false},
    dynamic: false,
    rotatable: false,
    defaults: {},
    size: () => ({w: 64, h: 64}),
    create: spec => {
        const body = Bodies.circle(spec.x, spec.y, 30, {isStatic: true, isSensor: true});
        return {body, bodies: [body], state: {collected: false}};
    },
    collide: (inst, own, other, pair, sim) => {
        if (inst.state.collected || !isActiveBody(other)) return;
        inst.state.collected = true;
        sim.stars++;
        sim.emit('star', {inst});
    }
};

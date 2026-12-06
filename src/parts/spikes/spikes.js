import {placeStatic, rect} from "../shared/physics.js";

export default {
    type: 'spikes',
    tags: ['spikes', 'static'],
    editor: {inventory: false},
    dynamic: false,
    rotatable: true,
    resizable: ['w'],
    defaults: {w: 160},
    size: p => ({w: p.w, h: 30}),
    create: spec => {
        const body = rect(spec.x, spec.y + 5, spec.params.w, 20, {isStatic: true});
        return {body, bodies: placeStatic([body], spec)};
    },
    collide: (inst, own, other, pair, sim, phase) => {
        if (phase !== 'start') return;
        const target = other.plugin?.inst;
        if (target?.def.tags.includes('balloon') && !target.state.popped) {
            target.state.popped = true;
            sim.emit('pop', {inst: target});
            sim.removeInstance(target);
        }
    }
};

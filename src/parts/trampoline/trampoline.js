import {Body, isDynamicBody, rad, rect, Vector} from "../shared/physics.js";

export default {
    type: 'trampoline',
    tags: ['trampoline', 'static'],
    dynamic: false,
    rotatable: true,
    defaults: {power: 21},
    size: () => ({w: 140, h: 36}),
    create: spec => {
        const body = rect(spec.x, spec.y, 140, 36, {
            isStatic: true, angle: rad(spec.angle ?? 0), friction: 0.3, chamfer: {radius: 8}
        });
        return {body, bodies: [body], state: {pending: [], bounces: 0}};
    },
    collide: (inst, own, other, pair, sim, phase) => {
        if (phase !== 'start' || !isDynamicBody(other)) return;
        inst.state.pending.push(other.parent);
    },
    after: (inst, sim) => {
        const {pending} = inst.state;
        if (!pending.length) return;
        const a = rad(inst.spec.angle ?? 0);
        const n = {x: Math.sin(a), y: -Math.cos(a)}; // pad normal (up when angle = 0)
        for (const body of pending) {
            const v = Body.getVelocity(body);
            const vn = Vector.dot(v, n);
            const tangent = Vector.sub(v, Vector.mult(n, vn));
            const power = inst.spec.params.power;
            Body.setVelocity(body, Vector.add(tangent, Vector.mult(n, Math.max(vn, power))));
            inst.state.bounces++;
            sim.emit('bounce', {inst});
        }
        inst.state.pending = [];
    }
};

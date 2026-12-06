import {Body, dirOf, rad, rect, Vector} from "../shared/physics.js";

export default {
    type: 'fan',
    tags: ['fan', 'static', 'powered'],
    editor: {options: [{key: 'on', values: [true, false], colors: {true: 'green', false: 'grey'}}]},
    dynamic: false,
    rotatable: true,
    defaults: {on: true, length: 460},
    size: () => ({w: 70, h: 100}),
    create: spec => {
        const body = rect(spec.x, spec.y, 70, 100, {isStatic: true, angle: rad(spec.angle ?? 0), chamfer: {radius: 10}});
        return {body, bodies: [body], state: {on: spec.params.on}};
    },
    toggle: inst => { inst.state.on = !inst.state.on; },
    step: (inst, sim) => {
        if (!inst.state.on) return;
        const d = dirOf(inst.spec);
        const len = inst.spec.params.length;
        const half = 70;
        const origin = {x: inst.spec.x, y: inst.spec.y};
        for (const body of sim.dynamicBodies()) {
            const rel = Vector.sub(body.position, origin);
            const along = Vector.dot(rel, d) - 35;
            const across = Math.abs(rel.x * -d.y + rel.y * d.x);
            if (along < 0 || along > len || across > half + 20) continue;
            const k = 1.3e-6 * body.area * (1 - 0.6 * along / len);
            Body.applyForce(body, body.position, Vector.mult(d, k));
        }
    }
};

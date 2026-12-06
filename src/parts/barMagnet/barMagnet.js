import {GRAVITY_SCALE} from "../../constants/constants.js";
import {Body, rad, rect, Vector} from "../shared/physics.js";
import {toWorld} from "../shared/fire.js";

export const BAR_W = 110, BAR_H = 44;
/** Pull and push at the face, in units of the pulled body's weight. */
const PULL = 2.4, PUSH = 2.8;

/** Magnetic poles: N is painted red, S blue. */
export const POLE_COLORS = {N: 0xdc2626, S: 0x2563eb};

/** What a magnet's face does to a body: 1 pulls, −1 pushes, 0 nothing. */
export const magnetPull = (face, body) => {
    const def = body.plugin.inst?.def;
    if (!def) return 0;
    if (def.tags.includes('magnetic')) return body.plugin.inst.spec.params.pole === face ? -1 : 1;
    return def.tags.includes('metal') ? 1 : 0;
};

/**
 * "Магніт": a permanent magnet. Its face (down at angle 0) is one pole, pole: 'N'
 * (red) or 'S' (blue). It always pulls iron (the heavy ball). A magnet ball is a
 * magnet too: different poles pull each other, the same poles push each other away.
 * It acts only in front of its face, stronger the closer.
 */
export default {
    type: 'barMagnet',
    tags: ['barMagnet', 'static'],
    editor: {palette: [{params: {pole: 'N'}}, {params: {pole: 'S'}}], options: [{key: 'pole', values: ['N', 'S'], colors: {N: 'red', S: 'blue'}}]},
    dynamic: false,
    rotatable: true,
    defaults: {pole: 'N', range: 260},
    size: () => ({w: BAR_W, h: BAR_H}),
    create: spec => {
        const body = rect(spec.x, spec.y, BAR_W, BAR_H, {isStatic: true, angle: rad(spec.angle ?? 0), chamfer: {radius: 8}, friction: 0.8});
        return {body, bodies: [body]};
    },
    step: (inst, sim) => {
        const {pole, range} = inst.spec.params;
        const face = toWorld(inst.spec, {x: 0, y: BAR_H / 2 + 4});
        const a = rad(inst.spec.angle ?? 0);
        const normal = {x: -Math.sin(a), y: Math.cos(a)};
        for (const body of sim.dynamicBodies()) {
            if (body.plugin.inst?.state.frozen) continue;
            const pull = magnetPull(pole, body);
            if (!pull) continue;
            const rel = Vector.sub(body.position, face);
            const dist = Vector.magnitude(rel);
            if (dist >= range || dist < 1 || Vector.dot(rel, normal) < -10) continue;
            const f = body.mass * GRAVITY_SCALE * (pull > 0 ? PULL : PUSH) * (1 - dist / range);
            Body.applyForce(body, body.position, Vector.mult(rel, -pull * f / dist));
        }
    }
};

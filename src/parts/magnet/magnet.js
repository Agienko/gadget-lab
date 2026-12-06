import {GRAVITY_SCALE} from "../../constants/constants.js";
import {Body, rad, rect} from "../shared/physics.js";

export const MAGNET_W = 100, MAGNET_H = 56, MAGNET_PAD_X = 40;
/** Pull at the face, in units of gravity: more than 1 holds a metal ball up. */
const PULL = 2.6;

const facePoint = spec => {
    const a = rad(spec.angle ?? 0);
    const d = MAGNET_H / 2 + 4;
    return {x: spec.x - Math.sin(a) * d, y: spec.y + Math.cos(a) * d};
};

/**
 * An electromagnet: while it has current it pulls metal parts (the heavy ball)
 * towards its face; without current it lets them go.
 */
export default {
    type: 'magnet',
    tags: ['magnet', 'static', 'electric'],
    sounds: {power: 'zap'},
    dynamic: false,
    rotatable: true,
    defaults: {range: 280},
    size: () => ({w: MAGNET_W, h: MAGNET_H}),
    electric: {
        load: true,
        // The two top corners.
        contacts: () => [{a: {x: -MAGNET_PAD_X, y: -MAGNET_H / 2}, pole: 0}, {a: {x: MAGNET_PAD_X, y: -MAGNET_H / 2}, pole: 1}]
    },
    create: spec => {
        const body = rect(spec.x, spec.y, MAGNET_W, MAGNET_H, {isStatic: true, angle: rad(spec.angle ?? 0), chamfer: {radius: 8}, friction: 0.9});
        return {body, bodies: [body]};
    },
    step: (inst, sim) => {
        if (!inst.state.powered) return;
        const face = facePoint(inst.spec);
        const range = inst.spec.params.range;
        for (const body of sim.dynamicBodies()) {
            const tags = body.plugin.inst?.def.tags ?? [];
            if (!tags.includes('metal') && !tags.includes('magnetic')) continue;
            const dx = face.x - body.position.x, dy = face.y - body.position.y;
            const dist = Math.hypot(dx, dy);
            if (dist >= range || dist < 1) continue;
            const f = body.mass * GRAVITY_SCALE * PULL * (1 - dist / range);
            Body.applyForce(body, body.position, {x: dx / dist * f, y: dy / dist * f});
        }
    }
};

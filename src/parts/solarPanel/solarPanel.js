import {placeStatic, rad, rect, Vector} from "../shared/physics.js";
import {shaded, toWorld} from "../shared/fire.js";

export const PANEL_W = 140, PANEL_H = 14;
/** Contacts at the feet: + on the right, − on the left (like a battery). */
export const SOLAR_PAD_X = 52, SOLAR_PAD_Y = 26;
/** Light is checked this often (physics steps). */
const LOOK_STEPS = 4;

/** Whether a light reaches the panel's face: close enough, in front of it, nothing in the way. */
const litBy = (inst, light, sim) => {
    if (light.inst.state.circuitGroup !== undefined && light.inst.state.circuitGroup === inst.state.circuitGroup) return false;
    const face = toWorld(inst.spec, {x: 0, y: -PANEL_H});
    const to = Vector.sub(light, face);
    const dist = Vector.magnitude(to);
    if (dist > light.range || dist < 1) return false;
    const a = rad(inst.spec.angle ?? 0);
    const normal = {x: Math.sin(a), y: -Math.cos(a)};
    if (Vector.dot(to, normal) < 0.2 * dist) return false;
    return !shaded(sim, light, face, [inst, light.inst]);
};

/**
 * "Сонячна панель": turns light into current. While a shining bulb or lamp is
 * close in front of its face (and nothing casts a shadow on it) it gives current
 * like a battery: + on the right, − on the left. A bulb on the panel's own wires
 * does not count: that would make light out of nothing.
 */
export default {
    type: 'solarPanel',
    tags: ['solarPanel', 'static', 'electric'],
    sounds: {power: 'lamp'},
    dynamic: false,
    rotatable: true,
    defaults: {},
    size: () => ({w: PANEL_W + 8, h: 64}),
    electric: {
        source: {plus: 0, minus: 1, active: inst => Boolean(inst.state.lit)},
        contacts: () => [{a: {x: SOLAR_PAD_X, y: SOLAR_PAD_Y}, pole: 0}, {a: {x: -SOLAR_PAD_X, y: SOLAR_PAD_Y}, pole: 1}]
    },
    create: spec => {
        const {x, y} = spec;
        const plate = rect(x, y - 8, PANEL_W, PANEL_H, {isStatic: true, chamfer: {radius: 4}});
        const foot = rect(x, y + 16, 60, 20, {isStatic: true, chamfer: {radius: 4}});
        return {body: plate, bodies: placeStatic([plate, foot], spec), state: {lit: false, look: 0}};
    },
    step: (inst, sim) => {
        if (inst.state.look-- > 0) return;
        inst.state.look = LOOK_STEPS;
        inst.state.lit = sim.lights.some(l => l.inst !== inst && litBy(inst, l, sim));
    }
};

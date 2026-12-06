import {rad, rect} from "../shared/physics.js";

export const BATTERY_W = 110, BATTERY_H = 50;
const TIP = 8;

/** The source of current: + on the right, − on the left. Current runs from + around a loop back to −. */
export default {
    type: 'battery',
    tags: ['battery', 'static', 'electric'],
    dynamic: false,
    rotatable: true,
    defaults: {},
    size: () => ({w: BATTERY_W + TIP * 2, h: BATTERY_H}),
    electric: {
        source: {plus: 0, minus: 1},
        contacts: () => [{a: {x: BATTERY_W / 2 + TIP, y: 0}, pole: 0}, {a: {x: -BATTERY_W / 2 - TIP, y: 0}, pole: 1}]
    },
    create: spec => {
        const body = rect(spec.x, spec.y, BATTERY_W, BATTERY_H, {isStatic: true, angle: rad(spec.angle ?? 0), chamfer: {radius: 10}});
        return {body, bodies: [body]};
    }
};

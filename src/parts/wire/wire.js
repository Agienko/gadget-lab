import {rad, rect} from "../shared/physics.js";

export const WIRE_H = 10;

/**
 * A wire: carries current between whatever touches it. It is not solid
 * (balls pass through it) and may lie across other parts.
 */
export default {
    type: 'wire',
    tags: ['wire', 'static', 'electric'],
    editor: {palette: [{params: {len: 200}}, {params: {len: 400}}]},
    dynamic: false,
    rotatable: true,
    resizable: ['len'],
    defaults: {len: 200},
    size: p => ({w: p.len, h: WIRE_H + 6}),
    electric: {
        contacts: p => [{a: {x: -p.len / 2, y: 0}, b: {x: p.len / 2, y: 0}}]
    },
    create: spec => {
        const body = rect(spec.x, spec.y, spec.params.len, WIRE_H, {
            isStatic: true, isSensor: true, angle: rad(spec.angle ?? 0),
            collisionFilter: {group: 0, category: 0, mask: 0}
        });
        return {body, bodies: [body]};
    }
};

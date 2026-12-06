import {rad, rect} from "../shared/physics.js";

export default {
    type: 'plank',
    tags: ['plank', 'static'],
    editor: {palette: [{params: {len: 260}}, {params: {len: 420}}]},
    dynamic: false,
    rotatable: true,
    resizable: ['len'],
    defaults: {len: 260},
    size: p => ({w: p.len, h: 22}),
    create: spec => {
        const body = rect(spec.x, spec.y, spec.params.len, 22, {
            isStatic: true, angle: rad(spec.angle ?? 0), friction: 0.4, chamfer: {radius: 6}
        });
        return {body, bodies: [body]};
    }
};

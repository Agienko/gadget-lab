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
    // Both ends: a rope from a plank end can hold a balloon or hang a load.
    tiePoints: spec => {
        const a = rad(spec.angle ?? 0), half = spec.params.len / 2;
        return [
            {x: spec.x - half * Math.cos(a), y: spec.y - half * Math.sin(a)},
            {x: spec.x + half * Math.cos(a), y: spec.y + half * Math.sin(a)}
        ];
    },
    create: spec => {
        const body = rect(spec.x, spec.y, spec.params.len, 22, {
            isStatic: true, angle: rad(spec.angle ?? 0), friction: 0.4, chamfer: {radius: 6}
        });
        return {body, bodies: [body]};
    }
};

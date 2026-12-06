import {rad, rect} from "../shared/physics.js";

export default {
    type: 'wall',
    tags: ['wall', 'static'],
    editor: {inventory: false},
    dynamic: false,
    rotatable: true,
    resizable: ['w', 'h'],
    defaults: {w: 200, h: 40},
    size: p => ({w: p.w, h: p.h}),
    create: spec => {
        const body = rect(spec.x, spec.y, spec.params.w, spec.params.h, {
            isStatic: true, angle: rad(spec.angle ?? 0), friction: 0.9, chamfer: {radius: 6}
        });
        return {body, bodies: [body]};
    }
};

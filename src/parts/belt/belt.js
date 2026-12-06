import {rad, rect} from "../shared/physics.js";
import {PULLEY_R} from "../../sim/drive.js";

/** Half the height of the belt loop: it runs around the pulleys. */
export const BELT_R = PULLEY_R;

/**
 * A drive belt, put on two axles by tapping them: from / to (part ids),
 * fromAxle / toAxle (axle index, 0 by default). It turns the second the same way
 * as the first, or the other way when crossed (cross: true). It stretches up to
 * params.max; its position, angle and length (len) follow the axles
 * (src/sim/drive.js resolveBelts). Not solid.
 */
export default {
    type: 'belt',
    tags: ['belt', 'static'],
    editor: {options: [{action: 'cross', wide: true, colors: {true: 'orange', false: 'primary'}}]},
    dynamic: false,
    rotatable: false,
    defaults: {max: 500},
    size: (p, spec) => ({w: (spec?.len ?? 100) + BELT_R * 2, h: BELT_R * 2 + 4}),
    drive: {belt: true},
    create: spec => {
        const body = rect(spec.x, spec.y, Math.max(1, spec.len ?? 100), BELT_R * 2, {
            isStatic: true, isSensor: true, angle: rad(spec.angle ?? 0),
            collisionFilter: {group: 0, category: 0, mask: 0}
        });
        return {body, bodies: [body]};
    }
};

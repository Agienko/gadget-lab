import {Body, isDynamicBody, placeStatic, rad, rect, Vector} from "../shared/physics.js";

export const SPRING_W = 100;
export const SPRING_BASE_H = 16;
export const SPRING_PLATE_H = 14;
/** Plate height above the base: squeezed before the release, stretched after it. */
export const SPRING_SQUEEZED = 18;
export const SPRING_STRETCHED = 58;
const RELEASE_STEPS = 5;

export const SPRING_H = 50;
/** Local y of the base centre and of the plate centre for a given stretch (angle = 0). */
export const SPRING_BASE_Y = SPRING_H / 2 - SPRING_BASE_H / 2;
export const plateY = stretch => SPRING_BASE_Y - SPRING_BASE_H / 2 - stretch - SPRING_PLATE_H / 2;

const normalOf = spec => {
    const a = rad(spec.angle ?? 0);
    return {x: Math.sin(a), y: -Math.cos(a)};
};

/**
 * A squeezed spring: once something touches its plate (or a linked button
 * fires), it snaps open and kicks everything on the plate away. Works once per run.
 */
export default {
    type: 'spring',
    tags: ['spring', 'static', 'powered'],
    editor: {options: [{key: 'touch', values: [true, false], wide: true, colors: {true: 'green', false: 'orange'}}]},
    dynamic: false,
    rotatable: true,
    defaults: {power: 22, touch: true},
    size: () => ({w: SPRING_W + 10, h: SPRING_H}),
    create: spec => {
        const {x, y} = spec;
        // The spec point is the middle of the squeezed spring; the base sits at the bottom.
        const base = rect(x, y + SPRING_BASE_Y, SPRING_W + 10, SPRING_BASE_H, {isStatic: true, friction: 0.5, chamfer: {radius: 4}});
        const plate = rect(x, y + plateY(SPRING_SQUEEZED), SPRING_W, SPRING_PLATE_H, {isStatic: true, friction: 0.5, chamfer: {radius: 5}});
        plate.plugin.role = 'plate';
        return {
            body: base,
            bodies: placeStatic([base, plate], spec),
            state: {plate, touching: new Set(), fire: false, released: false, stretch: SPRING_SQUEEZED, kicks: 0}
        };
    },
    collide: (inst, own, other) => {
        if (own.plugin.role !== 'plate' || !isDynamicBody(other)) return;
        inst.state.touching.add(other.parent);
        if (inst.spec.params.touch) inst.state.fire = true;
    },
    toggle: inst => { inst.state.fire = true; },
    after: (inst, sim) => {
        const {state, spec} = inst;
        if (state.fire && !state.released) {
            state.released = true;
            const n = normalOf(spec);
            for (const body of state.touching) {
                const v = Body.getVelocity(body);
                const vn = Vector.dot(v, n);
                const tangent = Vector.sub(v, Vector.mult(n, vn));
                Body.setVelocity(body, Vector.add(tangent, Vector.mult(n, Math.max(vn, spec.params.power))));
            }
            state.kicks++;
            sim.emit('spring', {inst});
        }
        state.fire = false;
        state.touching.clear();
        // Open the plate over a few steps (it only moves; the kick is the velocity above).
        if (state.released && state.stretch < SPRING_STRETCHED) {
            const prev = state.stretch;
            state.stretch = Math.min(SPRING_STRETCHED, prev + (SPRING_STRETCHED - SPRING_SQUEEZED) / RELEASE_STEPS);
            Body.translate(state.plate, Vector.mult(normalOf(spec), state.stretch - prev));
        }
    }
};

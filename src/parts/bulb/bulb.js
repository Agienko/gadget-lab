import {Bodies, placeStatic, rect} from "../shared/physics.js";

/** A goal bulb counts once it has shone this many steps in a row (the player sees it light up first). */
export const BULB_GOAL_STEPS = 36;
/** The two contacts stick out of the sides of the base: current goes in one and out of the other. */
export const BULB_PAD_X = 28, BULB_PAD_Y = 34;

/** A light bulb: shines while it has current. Can be the level goal. */
export default {
    type: 'bulb',
    tags: ['bulb', 'static', 'electric'],
    sounds: {power: 'lamp'},
    editor: {inventory: false, options: [{key: 'goal', values: [true, false], colors: {true: 'green', false: 'grey'}}]},
    dynamic: false,
    rotatable: true,
    defaults: {goal: false},
    size: () => ({w: 68, h: 90}),
    electric: {
        load: true,
        contacts: () => [{a: {x: -BULB_PAD_X, y: BULB_PAD_Y}, pole: 0}, {a: {x: BULB_PAD_X, y: BULB_PAD_Y}, pole: 1}]
    },
    create: spec => {
        const {x, y} = spec;
        const base = rect(x, y + 26, 34, 34, {isStatic: true, chamfer: {radius: 4}});
        const glass = Bodies.circle(x, y - 17, 26, {isStatic: true});
        return {body: base, bodies: placeStatic([base, glass], spec), state: {lit: 0, met: false}};
    },
    after: (inst, sim) => {
        const s = inst.state;
        s.lit = s.powered ? s.lit + 1 : 0;
        if (inst.spec.params.goal && !s.met && s.lit >= BULB_GOAL_STEPS) {
            s.met = true;
            sim.emit('goal', {inst});
        }
    },
    goal: inst => inst.spec.params.goal ? inst.state.met : undefined
};

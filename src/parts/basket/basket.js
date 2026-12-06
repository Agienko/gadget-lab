import {GOAL_HOLD_STEPS} from "../../constants/constants.js";
import {Body, isActiveBody, placeStatic, rect, Vector} from "../shared/physics.js";

export default {
    type: 'basket',
    tags: ['basket', 'static', 'goal'],
    editor: {inventory: false, options: [{key: 'accept', values: ['ball', 'crate', 'balloon', 'metal', 'any'], wide: true}]},
    dynamic: false,
    rotatable: false,
    defaults: {accept: 'ball'},
    size: () => ({w: 160, h: 120}),
    create: spec => {
        const {x, y} = spec;
        const w = 160, h = 120, t = 16;
        const opts = {isStatic: true, friction: 0.6, restitution: 0};
        const bottom = rect(x, y + h / 2 - t / 2, w, t, opts);
        const left = rect(x - w / 2 + t / 2, y, t, h, opts);
        const right = rect(x + w / 2 - t / 2, y, t, h, opts);
        const sensor = rect(x, y + t / 2, w - 2 * t, h - 2 * t, {isStatic: true, isSensor: true});
        sensor.plugin.role = 'sensor';
        return {body: bottom, bodies: placeStatic([bottom, left, right, sensor], spec), state: {hold: 0, seen: false, met: false}};
    },
    collide: (inst, own, other) => {
        if (own.plugin.role !== 'sensor' || !isActiveBody(other)) return;
        const target = other.plugin?.inst;
        const accept = inst.spec.params.accept;
        if (accept === 'any' || target?.def.tags.includes(accept)) inst.state.seen = true;
        // The basket works like a net: it soaks up speed so things stay in.
        Body.setVelocity(other.parent, Vector.mult(Body.getVelocity(other.parent), 0.9));
    },
    after: (inst, sim) => {
        const s = inst.state;
        s.hold = s.seen ? s.hold + 1 : 0;
        s.seen = false;
        if (!s.met && s.hold >= GOAL_HOLD_STEPS) {
            s.met = true;
            sim.emit('goal', {inst});
        }
    },
    goal: inst => inst.state.met
};

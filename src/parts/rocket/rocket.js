import {GRAVITY_SCALE} from "../../constants/constants.js";
import {Body, isActiveBody, rad, rect, Vector} from "../shared/physics.js";
import {flameAt, onBody, toWorld} from "../shared/fire.js";

export const ROCKET_W = 96, ROCKET_H = 30;
/** Thrust in units of the rocket's weight, and how long the fuel lasts (physics steps of 1/120 s). */
const THRUST = 3.2;
/** Top speed while the engine pushes (px per 1/60 s, as matter-js measures velocity), and its friction then (it glides on a surface). */
const MAX_SPEED = 30, BURN_FRICTION = 0.03;
export const FUEL_STEPS = 150;
/** The fuse sticks out of the tail (local −x); the exhaust flame burns behind it. */
export const TAIL_X = -ROCKET_W / 2;
const FRICTION = 0.3;
const EXHAUST = {x: TAIL_X - 20, y: 0, r: 20};

/**
 * "Ракета": stands still on its launch clamp until its fuse is lit — by a flame
 * at the tail, by a linked button or (touch: true) by anything that bumps it.
 * Then the burning fuel pushes gas back out of the tail and the gas pushes the
 * rocket forward (local +x) for a while: jet propulsion. While it burns it keeps
 * its direction, and its exhaust is a flame too. Without fuel it just falls.
 */
export default {
    type: 'rocket',
    tags: ['rocket', 'dynamic', 'powered'],
    sounds: {impact: 'knock'},
    editor: {options: [{key: 'touch', values: [true, false], wide: true, colors: {true: 'green', false: 'orange'}}]},
    dynamic: true,
    rotatable: true,
    defaults: {touch: true},
    size: () => ({w: ROCKET_W + 12, h: ROCKET_H + 14}),
    /** A fuse cord goes on the rocket's own fuse at the tail. */
    firePoints: spec => [toWorld(spec, {x: TAIL_X, y: 0})],
    flames: inst => (inst.state.burning ? [{...onBody(inst.body, EXHAUST), r: EXHAUST.r}] : []),
    create: spec => {
        const body = rect(spec.x, spec.y, ROCKET_W, ROCKET_H, {
            angle: rad(spec.angle ?? 0), density: 0.002, friction: FRICTION, frictionAir: 0.012, restitution: 0.1,
            chamfer: {radius: [6, 14, 14, 6]}
        });
        const pose = {position: {x: spec.x, y: spec.y}, angle: rad(spec.angle ?? 0)};
        return {
            body, bodies: [body],
            state: {pose, frozen: true, ignite: false, burning: false, fuel: FUEL_STEPS, inertia: body.inertia}
        };
    },
    toggle: inst => { inst.state.ignite = true; },
    collide: (inst, own, other, pair, sim, phase) => {
        if (phase === 'start' && inst.spec.params.touch && inst.state.frozen && isActiveBody(other)) inst.state.ignite = true;
    },
    step: (inst, sim) => {
        const b = inst.body, s = inst.state;
        if (s.frozen && flameAt(sim, onBody(b, {x: TAIL_X, y: 0}), 12, inst)) s.ignite = true;
        if (s.frozen && s.ignite) {
            s.frozen = false;
            s.burning = true;
            Body.setInertia(b, Infinity);
            b.friction = BURN_FRICTION;
            sim.emit('ignite', {inst});
        }
        if (s.frozen) {
            Body.setPosition(b, s.pose.position);
            Body.setAngle(b, s.pose.angle);
            Body.setVelocity(b, {x: 0, y: 0});
            Body.setAngularVelocity(b, 0);
            return;
        }
        if (!s.burning) return;
        // Keep the nose pointing the way it stood on the pad while the engine pushes.
        Body.setAngle(b, s.pose.angle);
        Body.setAngularVelocity(b, 0);
        const dir = {x: Math.cos(b.angle), y: Math.sin(b.angle)};
        // Matter keeps the friction of a resting contact from step to step ("warm start"), which would
        // hold a rocket that lay still on a surface: let it slide on its belly instead.
        for (const pair of sim.engine.pairs.list) {
            if (pair.bodyA.parent !== b && pair.bodyB.parent !== b) continue;
            for (const c of pair.contacts) c.tangentImpulse = 0;
        }
        if (Vector.dot(b.velocity, dir) < MAX_SPEED) Body.applyForce(b, b.position, Vector.mult(dir, b.mass * GRAVITY_SCALE * THRUST));
        // Out of fuel, or above the board (it must not fly away): the engine stops and it falls.
        if (--s.fuel <= 0 || b.position.y < 0) {
            s.burning = false;
            Body.setInertia(b, s.inertia);
            b.friction = FRICTION;
        }
    }
};

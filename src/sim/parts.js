import Matter from 'matter-js';
import {GOAL_HOLD_STEPS, GRAVITY_SCALE} from "../constants/constants.js";

/**
 * Physics logic of every part type. No rendering here: this file runs both in
 * the browser and headless in tests (see tests/levels.test.js).
 *
 * A part definition:
 *   tags        what the part is ("ball", "dynamic"...), used by goals
 *   dynamic     true when the part moves during simulation
 *   rotatable   whether the player may rotate it
 *   defaults    default params
 *   size(p)     unrotated width/height (hit area, icons)
 *   create(spec)            → {body, bodies, constraints, state}
 *   step(inst, sim)         before each physics step (forces)
 *   after(inst, sim)        after each physics step
 *   collide(inst, own, other, pair, sim, phase)  phase: 'start' | 'active'
 *   toggle(inst, sim)       switched by a linked button
 *   goal(inst)              undefined → not a goal, otherwise true/false
 */

const {Bodies, Body, Constraint, Vector} = Matter;

export const rad = deg => deg * Math.PI / 180;

const DOMINO_ASSIST = 0.04;
const SEESAW_LIMIT = rad(22);

/** A standing domino hit from the side starts tipping away from the hit instead of sliding. */
const dominoKick = (b, hitter, start) => {
    if (Math.abs(b.angle - start) > 0.1) return;
    const side = Vector.dot(Vector.sub(b.position, hitter.position), {x: Math.cos(b.angle), y: Math.sin(b.angle)});
    Body.setAngularVelocity(b, b.angularVelocity + Math.sign(side) * 0.012);
};

const rect = (x, y, w, h, opts = {}) => Bodies.rectangle(x, y, w, h, opts);

/** Rotate static helper bodies built at local offsets around the part origin. */
const placeStatic = (bodies, spec) => {
    const a = rad(spec.angle ?? 0);
    if (a) bodies.forEach(b => Body.rotate(b, a, {x: spec.x, y: spec.y}));
    return bodies;
};

const dirOf = spec => {
    const a = rad(spec.angle ?? 0);
    return {x: Math.cos(a), y: Math.sin(a)};
};

const isDynamicBody = body => !body.isStatic && !body.isSensor;

/** A running belt drives what it carries itself, so it has no friction; a stopped one holds things. */
const beltFriction = inst => {
    inst.body.friction = inst.state.on ? 0 : 0.6;
    inst.body.frictionStatic = inst.state.on ? 0 : 0.8;
};
// Something that can trigger goals: dynamic and not a domino still waiting for a push.
const isActiveBody = body => isDynamicBody(body) && !body.parent.plugin.inst?.state.frozen;

const ball = (radius, options) => ({
    tags: ['ball', 'dynamic'],
    dynamic: true,
    rotatable: false,
    defaults: {},
    size: () => ({w: radius * 2, h: radius * 2}),
    create: spec => {
        const body = Bodies.circle(spec.x, spec.y, radius, {
            friction: 0.08, frictionStatic: 0.5, frictionAir: 0.002, ...options
        });
        return {body, bodies: [body]};
    }
});

export const PARTS = {
    ball: ball(30, {density: 0.0015, restitution: 0.5}),
    heavyBall: ball(38, {density: 0.008, restitution: 0.12, friction: 0.12}),
    bouncyBall: ball(26, {density: 0.0006, restitution: 0.88, frictionAir: 0.004}),

    crate: {
        tags: ['crate', 'dynamic'],
        dynamic: true,
        rotatable: true,
        defaults: {},
        size: () => ({w: 80, h: 80}),
        create: spec => {
            const body = rect(spec.x, spec.y, 80, 80, {
                angle: rad(spec.angle ?? 0), density: 0.0014, friction: 0.5, restitution: 0.05, chamfer: {radius: 6}
            });
            return {body, bodies: [body]};
        }
    },

    domino: {
        tags: ['domino', 'dynamic'],
        dynamic: true,
        rotatable: true,
        defaults: {},
        size: () => ({w: 24, h: 110}),
        create: spec => {
            const body = rect(spec.x, spec.y, 24, 110, {
                angle: rad(spec.angle ?? 0), density: 0.002, friction: 0.8, frictionStatic: 1.2, restitution: 0.02
            });
            // A domino waits in place until something moving touches it, so a
            // tilted or hanging domino cannot fall onto a button by itself.
            // It stays a normal dynamic body (a hit transfers momentum); while
            // waiting it is just put back to its pose before every step.
            const pose = {position: {x: spec.x, y: spec.y}, angle: rad(spec.angle ?? 0)};
            return {body, bodies: [body], state: {start: pose.angle, pose, frozen: true, wakeBy: null}};
        },
        step: inst => {
            const b = inst.body;
            const {state} = inst;
            if (state.frozen) {
                Body.setPosition(b, state.pose.position);
                Body.setAngle(b, state.pose.angle);
                Body.setVelocity(b, {x: 0, y: 0});
                Body.setAngularVelocity(b, 0);
                return;
            }
            // Gameplay assist: once knocked over a little, a domino keeps falling
            // (pure Matter dominoes tend to lean on each other and stall).
            const tilt = Math.atan2(Math.sin(b.angle - inst.state.start), Math.cos(b.angle - inst.state.start));
            const abs = Math.abs(tilt);
            if (abs > 0.1 && abs < 1.4) b.torque += Math.sign(tilt) * b.mass * DOMINO_ASSIST;
        },
        collide: (inst, own, other, pair, sim, phase) => {
            if (phase !== 'start' || other.isStatic || other.isSensor) return;
            const hitter = other.parent;
            if (inst.state.frozen) {
                // Another waiting domino does not count as a push.
                if (hitter.plugin.inst?.state.frozen) return;
                inst.state.wakeBy ??= hitter;
                return;
            }
            dominoKick(inst.body, hitter, inst.state.start);
        },
        // Wake up after the physics step that had the hit.
        after: inst => {
            const {state} = inst;
            if (!state.frozen || !state.wakeBy) return;
            state.frozen = false;
            dominoKick(inst.body, state.wakeBy, state.start);
            state.wakeBy = null;
        }
    },

    balloon: {
        tags: ['balloon', 'dynamic'],
        dynamic: true,
        rotatable: false,
        defaults: {},
        size: () => ({w: 76, h: 90}),
        create: spec => {
            const body = Bodies.circle(spec.x, spec.y, 38, {
                density: 0.0004, frictionAir: 0.015, restitution: 0.3, friction: 0.02
            });
            return {body, bodies: [body], state: {popped: false}};
        },
        step: (inst) => {
            if (inst.state.popped) return;
            const b = inst.body;
            Body.applyForce(b, b.position, {x: 0, y: -b.mass * GRAVITY_SCALE * 1.8});
        },
        after: (inst, sim) => {
            if (!inst.state.popped && inst.body.position.y < -300) sim.removeInstance(inst);
        }
    },

    plank: {
        tags: ['plank', 'static'],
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
    },

    wall: {
        tags: ['wall', 'static'],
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
    },

    trampoline: {
        tags: ['trampoline', 'static'],
        dynamic: false,
        rotatable: true,
        defaults: {power: 21},
        size: () => ({w: 140, h: 36}),
        create: spec => {
            const body = rect(spec.x, spec.y, 140, 36, {
                isStatic: true, angle: rad(spec.angle ?? 0), friction: 0.3, chamfer: {radius: 8}
            });
            return {body, bodies: [body], state: {pending: [], bounces: 0}};
        },
        collide: (inst, own, other, pair, sim, phase) => {
            if (phase !== 'start' || !isDynamicBody(other)) return;
            inst.state.pending.push(other.parent);
        },
        after: (inst, sim) => {
            const {pending} = inst.state;
            if (!pending.length) return;
            const a = rad(inst.spec.angle ?? 0);
            const n = {x: Math.sin(a), y: -Math.cos(a)}; // pad normal (up when angle = 0)
            for (const body of pending) {
                const v = Body.getVelocity(body);
                const vn = Vector.dot(v, n);
                const tangent = Vector.sub(v, Vector.mult(n, vn));
                const power = inst.spec.params.power;
                Body.setVelocity(body, Vector.add(tangent, Vector.mult(n, Math.max(vn, power))));
                inst.state.bounces++;
                sim.emit('bounce', {inst});
            }
            inst.state.pending = [];
        }
    },

    seesaw: {
        tags: ['seesaw'],
        dynamic: true,
        rotatable: false,
        defaults: {tilt: -1}, // -1: left end down, 1: right end down, 0: level
        size: () => ({w: 380, h: 100}),
        create: spec => {
            const group = Body.nextGroup(true);
            const plank = rect(spec.x, spec.y, 380, 20, {
                angle: spec.params.tilt * SEESAW_LIMIT,
                density: 0.002, friction: 0.6, chamfer: {radius: 6}, collisionFilter: {group}
            });
            const base = Bodies.polygon(spec.x, spec.y + 62, 3, 50, {
                isStatic: true, angle: Math.PI / 2, collisionFilter: {group}
            });
            const pivot = Constraint.create({
                pointA: {x: spec.x, y: spec.y}, bodyB: plank, pointB: {x: 0, y: 0}, length: 0, stiffness: 1
            });
            return {body: plank, bodies: [plank, base], constraints: [pivot]};
        },
        step: inst => {
            const b = inst.body;
            const limit = SEESAW_LIMIT;
            if (Math.abs(b.angle) > limit) {
                Body.setAngle(b, Math.sign(b.angle) * limit);
                Body.setAngularVelocity(b, 0);
            }
        }
    },

    fan: {
        tags: ['fan', 'static', 'powered'],
        dynamic: false,
        rotatable: true,
        defaults: {on: true, length: 460},
        size: () => ({w: 70, h: 100}),
        create: spec => {
            const body = rect(spec.x, spec.y, 70, 100, {isStatic: true, angle: rad(spec.angle ?? 0), chamfer: {radius: 10}});
            return {body, bodies: [body], state: {on: spec.params.on}};
        },
        toggle: inst => { inst.state.on = !inst.state.on; },
        step: (inst, sim) => {
            if (!inst.state.on) return;
            const d = dirOf(inst.spec);
            const len = inst.spec.params.length;
            const half = 70;
            const origin = {x: inst.spec.x, y: inst.spec.y};
            for (const body of sim.dynamicBodies()) {
                const rel = Vector.sub(body.position, origin);
                const along = Vector.dot(rel, d) - 35;
                const across = Math.abs(rel.x * -d.y + rel.y * d.x);
                if (along < 0 || along > len || across > half + 20) continue;
                const k = 1.3e-6 * body.area * (1 - 0.6 * along / len);
                Body.applyForce(body, body.position, Vector.mult(d, k));
            }
        }
    },

    conveyor: {
        tags: ['conveyor', 'static', 'powered'],
        dynamic: false,
        rotatable: true,
        defaults: {on: true, dir: 1, speed: 5},
        size: () => ({w: 320, h: 34}),
        create: spec => {
            const body = rect(spec.x, spec.y, 320, 34, {
                isStatic: true, angle: rad(spec.angle ?? 0), chamfer: {radius: 16}
            });
            const inst = {body, bodies: [body], state: {on: spec.params.on, touching: new Map()}};
            beltFriction(inst);
            return inst;
        },
        toggle: inst => {
            inst.state.on = !inst.state.on;
            beltFriction(inst);
        },
        collide: (inst, own, other, pair) => {
            if (isDynamicBody(other)) inst.state.touching.set(other.parent, pair.collision.normal);
        },
        after: inst => {
            const {touching} = inst.state;
            if (inst.state.on) {
                const d = Vector.mult(dirOf(inst.spec), inst.spec.params.dir);
                const target = inst.spec.params.speed;
                const beltAngle = inst.body.angle;
                for (const [body, normal] of touching) {
                    // Carry the body along the surface it touches: on the flat top that is the belt
                    // direction, on the rounded ends it lifts the body over the edge.
                    let t = {x: -normal.y, y: normal.x};
                    if (Vector.dot(t, d) < 0) t = Vector.neg(t);
                    const v = Body.getVelocity(body);
                    const vt = Vector.dot(v, t);
                    Body.setVelocity(body, Vector.add(v, Vector.mult(t, (target - vt) * 0.25)));
                    // A belt moves what lies on it without spinning it: damp the spin and keep
                    // boxes that lie almost flat level with the belt.
                    let w = body.angularVelocity * 0.2;
                    if (!body.circleRadius) {
                        const q = Math.PI / 2, rel = body.angle - beltAngle;
                        const err = rel - Math.round(rel / q) * q;
                        if (Math.abs(err) < 0.35) w -= err * 0.05;
                    }
                    Body.setAngularVelocity(body, w);
                }
            }
            touching.clear();
        }
    },

    spikes: {
        tags: ['spikes', 'static'],
        dynamic: false,
        rotatable: true,
        resizable: ['w'],
        defaults: {w: 160},
        size: p => ({w: p.w, h: 30}),
        create: spec => {
            const body = rect(spec.x, spec.y + 5, spec.params.w, 20, {isStatic: true});
            return {body, bodies: placeStatic([body], spec)};
        },
        collide: (inst, own, other, pair, sim, phase) => {
            if (phase !== 'start') return;
            const target = other.plugin?.inst;
            if (target?.def.tags.includes('balloon') && !target.state.popped) {
                target.state.popped = true;
                sim.emit('pop', {inst: target});
                sim.removeInstance(target);
            }
        }
    },

    basket: {
        tags: ['basket', 'static', 'goal'],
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
    },

    button: {
        tags: ['button', 'static'],
        dynamic: false,
        rotatable: true,
        defaults: {goal: false, links: []},
        size: () => ({w: 100, h: 40}),
        create: spec => {
            const {x, y} = spec;
            const base = rect(x, y + 10, 100, 20, {isStatic: true, chamfer: {radius: 4}});
            const cap = rect(x, y - 6, 70, 12, {isStatic: true});
            const sensor = rect(x, y - 16, 80, 26, {isStatic: true, isSensor: true});
            sensor.plugin.role = 'sensor';
            return {body: base, bodies: placeStatic([base, cap, sensor], spec), state: {pressed: false}};
        },
        collide: (inst, own, other, pair, sim, phase) => {
            if (inst.state.pressed || own.plugin.role !== 'sensor' || !isActiveBody(other)) return;
            inst.state.pressed = true;
            sim.emit('press', {inst});
            for (const id of inst.spec.params.links ?? []) sim.toggle(id);
        },
        goal: inst => inst.spec.params.goal ? inst.state.pressed : undefined
    },

    lamp: {
        tags: ['lamp', 'static', 'powered'],
        dynamic: false,
        rotatable: false,
        defaults: {on: false, goal: true},
        size: () => ({w: 60, h: 110}),
        create: spec => {
            const body = rect(spec.x, spec.y + 20, 50, 70, {isStatic: true, chamfer: {radius: 8}});
            return {body, bodies: [body], state: {on: spec.params.on}};
        },
        toggle: (inst, sim) => {
            inst.state.on = !inst.state.on;
            sim.emit('lamp', {inst});
        },
        goal: inst => inst.spec.params.goal ? inst.state.on : undefined
    },

    star: {
        tags: ['star', 'static'],
        dynamic: false,
        rotatable: false,
        defaults: {},
        size: () => ({w: 64, h: 64}),
        create: spec => {
            const body = Bodies.circle(spec.x, spec.y, 30, {isStatic: true, isSensor: true});
            return {body, bodies: [body], state: {collected: false}};
        },
        collide: (inst, own, other, pair, sim) => {
            if (inst.state.collected || !isActiveBody(other)) return;
            inst.state.collected = true;
            sim.stars++;
            sim.emit('star', {inst});
        }
    }
};

for (const [type, def] of Object.entries(PARTS)) def.type = type;

export const getPart = type => {
    const def = PARTS[type];
    if (!def) throw new Error(`Unknown part type: ${type}`);
    return def;
};

/** Normalised copy of a part spec: fills default params and angle. */
export const normalizeSpec = spec => {
    const def = getPart(spec.type);
    return {
        ...spec,
        angle: spec.angle ?? 0,
        params: {...def.defaults, ...structuredClone(spec.params ?? {})}
    };
};

/** Build bodies for a spec and tag every body with its instance. */
export const instantiate = rawSpec => {
    const spec = normalizeSpec(rawSpec);
    const def = getPart(spec.type);
    const made = def.create(spec);
    const inst = {
        id: spec.id,
        spec,
        def,
        body: made.body,
        bodies: made.bodies,
        constraints: made.constraints ?? [],
        state: made.state ?? {},
        removed: false
    };
    for (const b of inst.bodies) {
        b.plugin.inst = inst;
        for (const p of b.parts) {
            p.plugin.inst = inst;
            if (p !== b) p.plugin.role = b.plugin.role;
        }
    }
    return inst;
};

import Matter from 'matter-js';
import {GRAVITY_SCALE, PHYSICS_STEP_MS, WORLD_HEIGHT, WORLD_WIDTH} from "../constants/constants.js";
import {instantiate} from "./parts.js";
import {Circuit} from "./circuit.js";
import {Drive} from "./drive.js";
import {isLinked, linkFits, resolveLinks} from "./links.js";

const {Engine, Composite, Events, Bodies, Body} = Matter;

const MAX_STEPS_PER_UPDATE = 10;

/**
 * One run of a machine. Built from the list of part specs when the player
 * presses Start, thrown away on Stop. Fixed time step → the same layout always
 * gives the same result.
 */
export class Simulation {
    constructor(specs, {onEvent} = {}) {
        this.onEvent = onEvent ?? (() => {});
        this.engine = Engine.create({
            gravity: {x: 0, y: 1, scale: GRAVITY_SCALE},
            positionIterations: 10,
            velocityIterations: 8,
            constraintIterations: 4
        });
        this.world = this.engine.world;
        this.instances = new Map();
        this.stars = 0;
        this.steps = 0;
        this.won = false;
        this.accumulator = 0;

        this.#addBounds();
        for (const spec of resolveLinks(specs)) {
            if (!isLinked(spec) || linkFits(spec)) this.#add(spec);
        }
        this.circuit = new Circuit([...this.instances.values()]);
        this.drive = new Drive([...this.instances.values()]);
        this.flames = [];
        this.lights = [];
        this.#noPerpetualMotion();
        this.pendingGoals = this.goals().filter(g => !g.met).map(g => g.inst);

        Events.on(this.engine, 'collisionStart', e => this.#onCollisions(e.pairs, 'start'));
        Events.on(this.engine, 'collisionActive', e => this.#onCollisions(e.pairs, 'active'));
    }

    #addBounds() {
        const t = 200;
        const opts = {isStatic: true, friction: 0.5, label: 'bound'};
        Composite.add(this.world, [
            Bodies.rectangle(WORLD_WIDTH / 2, WORLD_HEIGHT + t / 2, WORLD_WIDTH + 2 * t, t, opts),
            Bodies.rectangle(-t / 2, WORLD_HEIGHT / 2 - 400, t, WORLD_HEIGHT + 800, opts),
            Bodies.rectangle(WORLD_WIDTH + t / 2, WORLD_HEIGHT / 2 - 400, t, WORLD_HEIGHT + 800, opts)
        ]);
    }

    /**
     * A motor fed by a generator that the same motor turns would run for ever:
     * such a motor gets current but does not drive its belt (see motor.js).
     */
    #noPerpetualMotion() {
        const all = [...this.instances.values()];
        const generators = all.filter(i => i.def.electric?.source?.active && i.def.drive);
        for (const m of all.filter(i => i.spec.type === 'motor')) {
            m.state.selfFed = generators.some(g =>
                g.state.circuitGroup === m.state.circuitGroup && g.state.train === m.state.train);
        }
    }

    /** Flames and lights of this moment (src/parts/shared/fire.js). */
    #collectFireAndLight() {
        this.flames = [];
        this.lights = [];
        for (const inst of this.instances.values()) {
            if (inst.removed) continue;
            for (const f of inst.def.flames?.(inst) ?? []) this.flames.push({...f, inst});
            const light = inst.def.light?.(inst);
            if (light) this.lights.push({...light, inst});
        }
    }

    #add(spec) {
        const inst = instantiate(spec);
        this.instances.set(inst.id, inst);
        Composite.add(this.world, [...inst.bodies, ...inst.constraints]);
        return inst;
    }

    /** Add a part while running (menu demo). */
    addPart(spec) {
        return this.#add(spec);
    }

    emit(name, payload) {
        this.onEvent(name, payload);
    }

    get(id) {
        return this.instances.get(id);
    }

    removeInstance(inst) {
        if (inst.removed) return;
        inst.removed = true;
        Composite.remove(this.world, [...inst.bodies, ...inst.constraints]);
    }

    toggle(id) {
        const inst = this.instances.get(id);
        if (inst?.def.toggle) inst.def.toggle(inst, this);
    }

    *dynamicBodies() {
        for (const body of Composite.allBodies(this.world)) {
            if (!body.isStatic && !body.isSensor) yield body;
        }
    }

    #onCollisions(pairs, phase) {
        for (const pair of pairs) {
            const {bodyA, bodyB} = pair;
            if (phase === 'start' && !pair.isSensor) this.#impact(bodyA, bodyB, pair.collision.normal);
            const ia = bodyA.plugin.inst;
            const ib = bodyB.plugin.inst;
            if (ia?.def.collide && !ia.removed) ia.def.collide(ia, bodyA, bodyB, pair, this, phase);
            if (ib?.def.collide && !ib.removed) ib.def.collide(ib, bodyB, bodyA, pair, this, phase);
        }
    }

    #impact(a, b, normal) {
        const va = a.isStatic ? {x: 0, y: 0} : Body.getVelocity(a.parent);
        const vb = b.isStatic ? {x: 0, y: 0} : Body.getVelocity(b.parent);
        const speed = (vb.x - va.x) * normal.x + (vb.y - va.y) * normal.y;
        if (speed < 2.5) return;
        const moving = a.isStatic ? b : a;
        this.emit('impact', {speed, inst: moving.plugin.inst, x: moving.position.x, y: moving.position.y});
    }

    step() {
        this.circuit.update(this);
        this.drive.update(this);
        this.#collectFireAndLight();
        for (const inst of this.instances.values()) {
            if (!inst.removed) inst.def.step?.(inst, this);
        }
        Engine.update(this.engine, PHYSICS_STEP_MS);
        for (const inst of this.instances.values()) {
            if (!inst.removed) inst.def.after?.(inst, this);
        }
        this.steps++;
        if (this.won) return;
        const goals = this.goals();
        if (this.goalsMet(goals)) {
            this.won = true;
            const completed = goals.map(g => g.inst);
            const finalGoals = completed.filter(inst => this.pendingGoals.includes(inst));
            this.emit('win', {stars: this.stars, goals: finalGoals.length ? finalGoals : completed});
        } else {
            this.pendingGoals = goals.filter(g => !g.met).map(g => g.inst);
        }
    }

    /** Advance by real elapsed time (ms). */
    update(deltaMs) {
        this.accumulator = Math.min(this.accumulator + deltaMs, PHYSICS_STEP_MS * MAX_STEPS_PER_UPDATE);
        while (this.accumulator >= PHYSICS_STEP_MS) {
            this.step();
            this.accumulator -= PHYSICS_STEP_MS;
        }
    }

    goals() {
        const result = [];
        for (const inst of this.instances.values()) {
            const met = inst.def.goal?.(inst);
            if (met !== undefined) result.push({inst, met});
        }
        return result;
    }

    goalsMet(goals = this.goals()) {
        return goals.length > 0 && goals.every(g => g.met);
    }

    /** Headless run used by tests and the level validator. */
    runUntilWin(maxSeconds = 20) {
        const maxSteps = Math.round(maxSeconds * 1000 / PHYSICS_STEP_MS);
        while (!this.won && this.steps < maxSteps) this.step();
        return this.won;
    }

    destroy() {
        Events.off(this.engine);
        Composite.clear(this.world, false, true);
        Engine.clear(this.engine);
        this.instances.clear();
    }
}

import {Body, isActiveBody, placeStatic, rad, rect, Vector} from "../shared/physics.js";

/** Pipe colours: pipes of the same colour are connected. */
export const PIPE_COLORS = 4;

const W = 120, H = 110, WALL = 16;
const MIN_EXIT_SPEED = 7, MAX_EXIT_SPEED = 25;
/** Steps a ball is left alone after a jump, so it can leave the exit pipe. */
const COOLDOWN_STEPS = 45;

/** Point given in the pipe's own frame (mouth up at angle 0) → world. */
const toWorld = (spec, p) => Vector.add({x: spec.x, y: spec.y}, Vector.rotate(p, rad(spec.angle ?? 0)));

/** Direction out of the mouth. */
export const mouthDir = spec => Vector.rotate({x: 0, y: -1}, rad(spec.angle ?? 0));

/** The pipe a ball comes out of: the next one of the same colour (pipes form a loop). */
const exitFor = (inst, sim) => {
    const same = [...sim.instances.values()].filter(i =>
        i.spec.type === 'pipe' && !i.removed && i.spec.params.color === inst.spec.params.color);
    if (same.length < 2) return null;
    return same[(same.indexOf(inst) + 1) % same.length];
};

const teleport = (from, to, body, sim) => {
    const speed = Math.min(MAX_EXIT_SPEED, Math.max(MIN_EXIT_SPEED, Vector.magnitude(Body.getVelocity(body))));
    Body.setPosition(body, toWorld(to.spec, {x: 0, y: -10}));
    Body.setVelocity(body, Vector.mult(mouthDir(to.spec), speed));
    Body.setAngularVelocity(body, 0);
    body.plugin.pipeAt = sim.steps;
    from.state.jumps++;
    to.state.jumps++;
    sim.emit('teleport', {inst: from, to, x: body.position.x, y: body.position.y});
};

export default {
    type: 'pipe',
    tags: ['pipe', 'static'],
    editor: {options: [{key: 'color', values: [...Array(PIPE_COLORS).keys()], wide: true}]},
    dynamic: false,
    rotatable: true,
    defaults: {color: 0},
    size: () => ({w: W, h: H}),
    create: spec => {
        const local = (x, y, w, h, opts) => {
            const p = toWorld({...spec, angle: 0}, {x, y});
            return rect(p.x, p.y, w, h, opts);
        };
        const opts = {isStatic: true, friction: 0.3};
        const left = local(-(W - WALL) / 2, 0, WALL, H, opts);
        const right = local((W - WALL) / 2, 0, WALL, H, opts);
        const bottom = local(0, (H - WALL) / 2, W, WALL, opts);
        const sensor = local(0, 20, W - 2 * WALL - 8, 40, {isStatic: true, isSensor: true});
        sensor.plugin.role = 'sensor';
        return {body: bottom, bodies: placeStatic([left, right, bottom, sensor], spec), state: {jumps: 0}};
    },
    // Only balls fit through: they come out of the other pipe of the same colour.
    collide: (inst, own, other, pair, sim) => {
        if (own.plugin.role !== 'sensor' || !isActiveBody(other)) return;
        const body = other.parent;
        if (!body.plugin.inst?.def.tags.includes('ball')) return;
        if (body.plugin.pipeAt !== undefined && sim.steps - body.plugin.pipeAt < COOLDOWN_STEPS) return;
        const to = exitFor(inst, sim);
        if (to) teleport(inst, to, body, sim);
    }
};

import {WORLD_HEIGHT} from "../../constants/constants.js";
import {rad, rect, Vector} from "../shared/physics.js";
import {toSegment} from "../shared/fire.js";
import {ropeLine} from "../rope/rope.js";

/** How fast the fire runs along the cord: px per physics step (1/120 s), 240 px a second. */
export const FUSE_SPEED = 2;
/** The little flame at a burning tip. */
export const SPARK_R = 10;
/** A flame this close to the cord (beyond the flame's own radius) sets it alight. */
const CATCH_REACH = 6;
/** Steps the fire keeps burning at an end of the cord after it got there (time to light what lies there). */
export const END_STEPS = 90;
export const FUSE_H = 10;
/** Pieces of the hanging curve. */
const PIECES = 24;
/** The cord never hangs lower than this above the floor. */
const FLOOR_GAP = FUSE_H;

/** How close to a fire point a tap must be to put a cord on it. */
export const FIRE_PICK = 40;
/** Default length of the old, freely placed cord and of the inventory preview. */
const DEFAULT_LEN = 240;

/** Length of a cord laid between its two points (src/sim/links.js sets spec.len). */
const lenOf = spec => spec.len ?? spec.params?.len ?? DEFAULT_LEN;

/** How low the middle of a cord of this length hangs (longer cords sag more). */
export const fuseSag = len => 12 + len * 0.12;

/** Ends of the cord: from (0) and to (len), the line through spec x / y at its angle. */
export const fuseEnds = spec => {
    const a = rad(spec.angle ?? 0);
    const half = Vector.mult({x: Math.cos(a), y: Math.sin(a)}, lenOf(spec) / 2);
    const mid = {x: spec.x ?? 0, y: spec.y ?? 0};
    return {a: Vector.sub(mid, half), b: Vector.add(mid, half)};
};

/**
 * The cord as it hangs between its ends, sagging straight down on the board whatever
 * its angle (a parabola). Distances are measured along the cord in its starting pose
 * so a moving endpoint doesn't stretch or shrink the already burnt section.
 */
const pathBetween = (a, b, length) => {
    const span = Math.hypot(b.x - a.x, b.y - a.y);
    const sag = Math.max(0, Math.min(fuseSag(span), WORLD_HEIGHT - FLOOR_GAP - Math.max(a.y, b.y)));
    const pts = [], cum = [0];
    for (let i = 0; i <= PIECES; i++) {
        const t = i / PIECES;
        pts.push({x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + 4 * sag * t * (1 - t)});
        if (i) cum.push(cum[i - 1] + Vector.magnitude(Vector.sub(pts[i], pts[i - 1])));
    }
    const total = cum[PIECES];
    if (length === undefined) return {pts, cum, total};
    return {
        pts,
        cum: cum.map((d, i) => (total > 0 ? d / total : i / PIECES) * length),
        total: length
    };
};

export const fusePath = spec => {
    const {a, b} = fuseEnds(spec);
    return pathBetween(a, b);
};

const ropePoint = (inst, fallback) => {
    if (inst?.spec.type !== 'rope' || !inst.state.tie) return fallback;
    const {hook, end} = ropeLine(inst);
    return {x: (hook.x + end.x) / 2, y: (hook.y + end.y) / 2};
};

/** The point of a path at a distance d along it. */
export const pathPoint = (path, d) => {
    const {pts, cum} = path;
    let i = 1;
    while (i < PIECES && cum[i] < d) i++;
    const k = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    return Vector.add(pts[i - 1], Vector.mult(Vector.sub(pts[i], pts[i - 1]), Math.max(0, Math.min(1, k))));
};

/** Where the fire is right now: [distance along the cord] (one or two tips, or an end still burning). */
export const fuseTips = inst => {
    const s = inst.state, total = s.path.total;
    if (!s.burnt) return [];
    const tips = [];
    if (s.burnt.lo > 0 || s.endLo > 0) tips.push(s.burnt.lo);
    if (s.burnt.hi < total || s.endHi > 0) tips.push(s.burnt.hi);
    return tips;
};

/** Where a flame touches the path (distance along it), or null. */
const touch = (path, f) => {
    let best = null;
    for (let i = 1; i < path.pts.length; i++) {
        const {dist, at, t} = toSegment(f, path.pts[i - 1], path.pts[i]);
        if (dist > f.r + CATCH_REACH || (best && dist >= best.dist)) continue;
        const start = path.cum[i - 1];
        best = {dist, at, d: start + (path.cum[i] - start) * t};
    }
    return best;
};

/**
 * "Бікфордів шнур": a cord that burns. It is put on two fire points by tapping them,
 * like a wire on two contacts: from / fromPoint and to / toPoint (part ids and the
 * index of the point, see def.firePoints); one point can hold several cords, so
 * cords branch out from a candle. It reaches up to params.max and hangs between
 * its ends; its position, angle and length (len) follow the points (src/sim/links.js).
 * A flame (a candle, a spark from a piezo button, a rocket's exhaust) that touches it
 * anywhere sets it alight; the fire then runs to both ends at FUSE_SPEED, the burnt
 * cord is gone, and the tip is a small flame itself, so it lights whatever lies at
 * the end: a candle, a rocket's fuse, a rope, another cord.
 * Nothing bumps into it: it hangs over shelves and walls.
 */
export default {
    type: 'fuse',
    tags: ['fuse', 'static', 'fire'],
    sounds: {light: 'fire'},
    dynamic: false,
    rotatable: true,
    resizable: ['len'],
    defaults: {max: 700},
    size: (p, spec) => ({w: lenOf(spec ?? {params: p}), h: 24}),
    // The points are the other parts' def.firePoints (candle wick, piezo spark, rocket tail, rope).
    link: {pointsFrom: 'firePoints', keys: ['fromPoint', 'toPoint'], fits: (len, p) => len <= p.max, pick: FIRE_PICK,
        exclusive: false, sag: fuseSag},
    flames: inst => fuseTips(inst).map(d => ({...pathPoint(inst.state.path, d), r: SPARK_R})),
    create: spec => {
        // Only an outline for placement and taps: a sensor, so it touches nothing.
        const body = rect(spec.x, spec.y, Math.max(1, lenOf(spec)), FUSE_H, {isStatic: true, isSensor: true, angle: rad(spec.angle ?? 0)});
        return {body, bodies: [body], state: {path: fusePath(spec), burnt: null, endLo: 0, endHi: 0}};
    },
    after: (inst, sim) => {
        const {from, to} = inst.spec;
        if (from === undefined) return;
        const {path} = inst.state;
        const first = path.pts[0], last = path.pts[PIECES];
        const a = ropePoint(sim.get(from), first);
        const b = ropePoint(sim.get(to), last);
        if (a.x === first.x && a.y === first.y && b.x === last.x && b.y === last.y) return;
        inst.state.path = pathBetween(a, b, path.total);
    },
    step: (inst, sim) => {
        const s = inst.state, total = s.path.total;
        if (!s.burnt) {
            for (const f of sim.flames ?? []) {
                if (f.inst === inst) continue;
                const hit = touch(s.path, f);
                if (!hit) continue;
                s.burnt = {lo: hit.d, hi: hit.d};
                s.endLo = hit.d <= 0 ? END_STEPS : 0;
                s.endHi = hit.d >= total ? END_STEPS : 0;
                sim.emit('burn', {inst, x: hit.at.x, y: hit.at.y});
                return;
            }
            return;
        }
        if (s.burnt.lo > 0) {
            s.burnt.lo = Math.max(0, s.burnt.lo - FUSE_SPEED);
            if (s.burnt.lo === 0) s.endLo = END_STEPS;
        } else if (s.endLo > 0) s.endLo--;
        if (s.burnt.hi < total) {
            s.burnt.hi = Math.min(total, s.burnt.hi + FUSE_SPEED);
            if (s.burnt.hi === total) s.endHi = END_STEPS;
        } else if (s.endHi > 0) s.endHi--;
    }
};

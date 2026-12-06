import {Graphics, Polygon} from "pixi.js";
import {COPPER, COPPER_DARK, CURRENT} from "../shared/draw.js";
import {WORLD_HEIGHT, WORLD_WIDTH} from "../../constants/constants.js";
import {rad} from "../shared/physics.js";
import {WIRE_H} from "./wire.js";

/**
 * A flexible wire that sags under its own weight. Only the look: a little rope of
 * POINTS points (verlet), its ends pinned to the two contacts. The points live in
 * board coordinates on the PartView (view.rope), so when a contact is dragged the
 * wire swings after it instead of jumping. The art container is turned back to
 * the board's axes, so gravity always pulls down on screen.
 */

const POINTS = 14;
const GRAVITY = 0.0009;     // px per ms²
const DAMPING = 0.985;
const ITERATIONS = 24;
const STEP_MS = 1000 / 120;
const FLOOR_GAP = WIRE_H / 2 + 2;
/** Insulation colours [main, dark]: each wire gets one by its id, so wires lying side by side differ. */
const COLORS = [[0xdc2626, 0x7f1d1d], [0x2563eb, 0x1e3a8a], [0x16a34a, 0x14532d], [0x9333ea, 0x581c87]];
const colorOf = id => COLORS[[...String(id ?? '')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length];

/**
 * How much longer than the straight line the wire is: it hangs, goes taut near its max,
 * and sags no lower than the floor (room: px from the lower end down to the floor), so
 * it never lies crumpled there. A hanging wire of span s that sags d is about 8d² / 3s longer.
 */
const ropeLength = (len, max, room = Infinity) => {
    const sagRoom = Math.max(0, room) ** 2 * 8 / (3 * Math.max(len, 1));
    return len + Math.max(0, Math.min(30 + len * 0.1, (max - len) * 0.5, sagRoom));
};

/** The wire's two ends in board coordinates. */
const endsOf = spec => {
    const len = spec.len ?? 120, a = rad(spec.angle ?? 0);
    const dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2;
    return [{x: spec.x - dx, y: spec.y - dy}, {x: spec.x + dx, y: spec.y + dy}];
};

const newRope = (a, b) => ({
    pts: Array.from({length: POINTS}, (_, i) => {
        const t = i / (POINTS - 1);
        const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        return {x, y, px: x, py: y};
    }),
    acc: 0
});

/** One verlet step: fall, keep the segment lengths, pin the ends, stay on the board. */
const stepRope = (rope, a, b, seg, dtMs, bounded = true) => {
    const {pts} = rope;
    const g = GRAVITY * dtMs * dtMs;
    for (let i = 1; i < POINTS - 1; i++) {
        const p = pts[i];
        const vx = (p.x - p.px) * DAMPING, vy = (p.y - p.py) * DAMPING;
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + g;
    }
    for (let k = 0; k < ITERATIONS; k++) {
        pts[0].x = a.x; pts[0].y = a.y;
        pts[POINTS - 1].x = b.x; pts[POINTS - 1].y = b.y;
        for (let i = 0; i < POINTS - 1; i++) {
            const p = pts[i], q = pts[i + 1];
            const dx = q.x - p.x, dy = q.y - p.y;
            const d = Math.hypot(dx, dy) || 1e-6;
            const diff = (d - seg) / d / 2;
            const wp = i === 0 ? 0 : 1, wq = i + 1 === POINTS - 1 ? 0 : 1;
            const share = wp + wq;
            if (!share) continue;
            p.x += dx * diff * 2 * wp / share; p.y += dy * diff * 2 * wp / share;
            q.x -= dx * diff * 2 * wq / share; q.y -= dy * diff * 2 * wq / share;
        }
        if (bounded) for (let i = 1; i < POINTS - 1; i++) {
            const p = pts[i];
            if (p.y > WORLD_HEIGHT - FLOOR_GAP) {
                // On the floor: it stops sliding.
                p.y = WORLD_HEIGHT - FLOOR_GAP;
                p.px = p.x;
                p.py = p.y;
            }
            p.x = Math.max(FLOOR_GAP, Math.min(WORLD_WIDTH - FLOOR_GAP, p.x));
        }
    }
};

const segment = (spec, bounded = true) => {
    const room = bounded ? WORLD_HEIGHT - FLOOR_GAP - Math.max(...endsOf(spec).map(p => p.y)) : Infinity;
    return ropeLength(spec.len ?? 120, spec.params.max, room) / (POINTS - 1);
};

/** Advance the rope by dt (fixed steps, so it behaves the same at any frame rate). */
const simulate = (view, dt) => {
    const rope = view.rope;
    const [a, b] = endsOf(view.spec);
    const seg = segment(view.spec);
    rope.acc = Math.min(rope.acc + dt, STEP_MS * 6);
    while (rope.acc >= STEP_MS) {
        stepRope(rope, a, b, seg, STEP_MS);
        rope.acc -= STEP_MS;
    }
};

/** Let the rope come to rest at once. Icons (no contacts) are not kept inside the board. */
const settle = (view, bounded) => {
    const [a, b] = endsOf(view.spec);
    const seg = segment(view.spec, bounded);
    for (let i = 0; i < 400; i++) stepRope(view.rope, a, b, seg, STEP_MS, bounded);
};

/** A smooth line through the rope points, in the art's coordinates (board axes, origin at the spec). */
const tracePath = (g, pts, ox, oy) => {
    g.moveTo(pts[0].x - ox, pts[0].y - oy);
    for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1];
        g.quadraticCurveTo(p.x - ox, p.y - oy, (p.x + q.x) / 2 - ox, (p.y + q.y) / 2 - oy);
    }
    const last = pts[pts.length - 1];
    g.lineTo(last.x - ox, last.y - oy);
};

/** Points at fractions t (0..1) of the rope's length. */
const pointAt = (pts, t) => {
    let total = 0;
    const lens = [];
    for (let i = 0; i < pts.length - 1; i++) {
        const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        lens.push(l);
        total += l;
    }
    let d = t * total;
    for (let i = 0; i < lens.length; i++) {
        if (d <= lens[i] || i === lens.length - 1) {
            const k = lens[i] ? Math.min(1, d / lens[i]) : 0;
            return {x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k};
        }
        d -= lens[i];
    }
    return pts[0];
};

const draw = view => {
    const {spec, rope} = view;
    const {pts} = rope;
    const ox = spec.x, oy = spec.y;
    const glow = view.parts.glow.clear();
    if (view.look.powered) {
        tracePath(glow, pts, ox, oy);
        glow.stroke({width: WIRE_H + 10, color: CURRENT, alpha: 0.35 + 0.25 * Math.sin(performance.now() / 90), cap: 'round', join: 'round'});
    }
    const [main, dark] = spec.len === undefined ? COLORS[0] : colorOf(spec.id);
    const g = view.parts.cable.clear();
    tracePath(g, pts, ox, oy);
    g.stroke({width: WIRE_H + 3, color: dark, cap: 'round', join: 'round'});
    tracePath(g, pts, ox, oy);
    g.stroke({width: WIRE_H, color: main, cap: 'round', join: 'round'});
    // A shine along the top of the insulation.
    tracePath(g, pts.map(p => ({x: p.x, y: p.y - 1})), ox, oy);
    g.stroke({width: 1.5, color: 0xffffff, alpha: 0.35, cap: 'round', join: 'round'});
    // Copper plugs on both ends.
    for (const p of [pts[0], pts[pts.length - 1]]) {
        g.circle(p.x - ox, p.y - oy, 5.5).fill(COPPER).stroke({width: 2, color: COPPER_DARK});
    }
    const sparks = view.parts.sparks.clear();
    for (const t of view.look.sparks ?? []) {
        const p = pointAt(pts, t);
        sparks.circle(p.x - ox, p.y - oy, 3);
    }
    sparks.fill(0xffffff);
};

/** Taps hit the wire along its curve, not only along the straight line between its ends. */
const updateHitArea = view => {
    const {spec, rope: {pts}} = view;
    const a = -rad(spec.angle ?? 0), c = Math.cos(a), s = Math.sin(a);
    const local = p => ({x: (p.x - spec.x) * c - (p.y - spec.y) * s, y: (p.x - spec.x) * s + (p.y - spec.y) * c});
    const pad = 20;
    const top = [], bottom = [];
    for (let i = 0; i < pts.length; i++) {
        const p = local(pts[i]);
        const q = local(pts[Math.min(i + 1, pts.length - 1)]), o = local(pts[Math.max(i - 1, 0)]);
        const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1;
        const nx = -dy / d * pad, ny = dx / d * pad;
        top.push(p.x + nx, p.y + ny);
        bottom.unshift(p.x - nx, p.y - ny);
    }
    view.hitArea = new Polygon([...top, ...bottom]);
};

/** Keep the art on the board's axes and draw the rope as it is now. */
const refresh = (view, dt) => {
    if (!view.rope) return;
    view.art.rotation = -view.rotation;
    simulate(view, dt);
    draw(view);
    if (view.eventMode !== 'none') updateHitArea(view);
};

export default {
    type: 'wire',
    build: view => {
        const spec = view.spec;
        view.parts.glow = view.art.addChild(new Graphics());
        view.parts.cable = view.art.addChild(new Graphics());
        view.parts.sparks = view.art.addChild(new Graphics());
        view.look.powered = false;
        const icon = spec.len === undefined;
        // A level wire is first built before it is laid between its contacts: no rope yet.
        if (!Number.isFinite(spec.x) || !Number.isFinite(spec.len ?? 0)) return;
        if (!view.rope) {
            view.rope = newRope(...endsOf(spec));
            // A wire that was already there hangs still; a new one drops and swings.
            if (icon || spec.locked) settle(view, !icon);
        }
        // Icons have no contacts: the wire is centred on its sag.
        if (icon) view.art.y = -Math.max(...view.rope.pts.map(p => p.y)) / 2;
        view.art.rotation = -rad(spec.angle ?? 0);
        draw(view);
    },
    /** Build mode: the wire keeps hanging and swinging after its contacts. */
    idle: (view, dt) => refresh(view, dt),
    // With current: a yellow glow and sparks running along the wire.
    sync: (view, inst, dt) => {
        view.look.powered = inst.state.powered;
        if (!inst.state.powered) view.look.sparks = [];
        else {
            const len = view.spec.len ?? 120;
            const want = Math.max(1, Math.round(len / 90));
            const sparks = view.look.sparks ??= [];
            while (sparks.length < want) sparks.push(Math.random());
            for (let i = 0; i < sparks.length; i++) sparks[i] = (sparks[i] + dt * 0.35 / Math.max(len, 1)) % 1;
        }
        refresh(view, dt);
    }
};

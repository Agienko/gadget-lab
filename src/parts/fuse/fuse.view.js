import {Graphics, Polygon} from "pixi.js";
import {rad} from "../shared/physics.js";
import {fusePath, fuseTips, pathPoint} from "./fuse.js";

const CORD = 0x92400e, CORD_DARK = 0x451a03, CORD_LIGHT = 0xd97706;
/** How thick the cord is drawn. */
const CORD_W = 5;
/** Distance between the twists drawn on the cord. */
const TWIST = 9;

/** Sparkler fire: sparks thrown from each burning tip (per frame), how far they fly and how long they live. */
const SPARKS_PER_FRAME = 10;
const SPARK_SPEED = 4, SPARK_LIFE = 24, SPARK_GRAVITY = 0.12;
const SPARK_COLORS = [0xfde047, 0xfbbf24, 0xf59e0b, 0xf97316, 0xea580c, 0xffffff];

/** Points of the path from d0 to d1 along it. */
const piece = (path, d0, d1) => {
    const pts = [pathPoint(path, d0)];
    path.pts.forEach((p, i) => {
        if (path.cum[i] > d0 && path.cum[i] < d1) pts.push(p);
    });
    pts.push(pathPoint(path, d1));
    return pts;
};

const trace = (g, pts, o) => {
    g.moveTo(pts[0].x - o.x, pts[0].y - o.y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x - o.x, pts[i].y - o.y);
};

/** A twisted cord along the path from d0 to d1, in the art's coordinates (board axes, origin o). */
const drawCord = (g, path, d0, d1, o) => {
    if (d1 - d0 < 1) return;
    const pts = piece(path, d0, d1);
    trace(g, pts, o);
    g.stroke({width: CORD_W + 2, color: CORD_DARK, cap: 'round', join: 'round'});
    trace(g, pts, o);
    g.stroke({width: CORD_W - 1, color: CORD, cap: 'round', join: 'round'});
    // Little slanted twists across the cord. They sit at fixed places along it,
    // so they stay put while the fire eats the cord (they do not crawl along).
    for (let d = Math.ceil((d0 + 2) / TWIST) * TWIST; d < d1 - 2; d += TWIST) {
        const p = pathPoint(path, d), q = pathPoint(path, d + 1);
        const tx = q.x - p.x, ty = q.y - p.y, n = Math.hypot(tx, ty) || 1;
        const ux = tx / n, uy = ty / n, h = CORD_W / 2 - 1;
        g.moveTo(p.x - o.x - ux * 2 + uy * h, p.y - o.y - uy * 2 - ux * h)
            .lineTo(p.x - o.x + ux * 2 - uy * h, p.y - o.y + uy * 2 + ux * h);
    }
    g.stroke({width: 1.5, color: CORD_LIGHT, cap: 'round'});
};

/** The whole cord, or what is left of it on both sides of the burnt part (burnt cord is simply gone). */
const drawFuse = (g, path, burnt, o) => {
    if (!burnt) return drawCord(g, path, 0, path.total, o);
    drawCord(g, path, 0, burnt.lo, o);
    drawCord(g, path, burnt.hi, path.total, o);
};

/** Taps hit the cord along its curve (in the view's own, turned frame), not only along the straight line. */
const hitAreaOf = (spec, path) => {
    const a = -rad(spec.angle ?? 0), c = Math.cos(a), s = Math.sin(a);
    const local = p => ({x: (p.x - spec.x) * c - (p.y - spec.y) * s, y: (p.x - spec.x) * s + (p.y - spec.y) * c});
    const pad = 20, top = [], bottom = [];
    path.pts.forEach((pt, i) => {
        const p = local(pt), q = local(path.pts[Math.min(i + 1, path.pts.length - 1)]), o = local(path.pts[Math.max(i - 1, 0)]);
        const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1;
        top.push(p.x - dy / d * pad, p.y + dx / d * pad);
        bottom.unshift(p.x + dy / d * pad, p.y - dx / d * pad);
    });
    return new Polygon([...top, ...bottom]);
};

const poseOf = spec => `${spec.x}|${spec.y}|${spec.angle}|${spec.len}`;

/** Draw the cord as it hangs for the spec now; the art stays on the board's axes so it sags down on screen. */
const redraw = view => {
    const spec = view.spec;
    const o = {x: spec.x ?? 0, y: spec.y ?? 0};
    view.look.path = fusePath(spec);
    // The board outlines a selected cord along its curve (like a wire).
    view.rope = Number.isFinite(spec.y) ? {pts: view.look.path.pts} : null;
    view.look.pose = poseOf(spec);
    view.art.rotation = -rad(spec.angle ?? 0);
    // Icons have no place on the board: centre the cord on its sag.
    view.art.y = Number.isFinite(spec.y) ? 0 : -(Math.max(...view.look.path.pts.map(p => p.y)) - o.y) / 2;
    drawFuse(view.parts.cord.clear(), view.look.path, null, o);
    view.look.hit = Number.isFinite(spec.y) ? hitAreaOf(spec, view.look.path) : null;
};

/** Move the sparks and throw new ones from the tips; f = frames passed (1 at 60 fps). */
const stepSparks = (sparks, tips, f) => {
    for (const p of tips) {
        for (let i = 0; i < SPARKS_PER_FRAME; i++) {
            const a = Math.random() * Math.PI * 2, v = SPARK_SPEED * (0.3 + Math.random());
            const life = SPARK_LIFE * (0.4 + Math.random() * 0.8);
            sparks.push({x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, life, max: life,
                color: SPARK_COLORS[(Math.random() * SPARK_COLORS.length) | 0], fork: Math.random() < 0.25});
        }
    }
    for (const s of sparks) {
        s.x += s.vx * f;
        s.y += s.vy * f;
        s.vy += SPARK_GRAVITY * f;
        s.vx *= 0.97;
        s.life -= f;
    }
    return sparks.filter(s => s.life > 0);
};

/** Sparks as short bright streaks (some fork like a sparkler's), and a white-hot glow at each tip. */
const drawSparks = (g, sparks, tips, o) => {
    g.clear();
    for (const p of tips) {
        g.circle(p.x - o.x, p.y - o.y, 16).fill({color: 0xf97316, alpha: 0.22});
        g.circle(p.x - o.x, p.y - o.y, 8).fill({color: 0xfbbf24, alpha: 0.75});
        g.circle(p.x - o.x, p.y - o.y, 4).fill(0xffffff).stroke({width: 1.5, color: 0xf59e0b});
    }
    for (const s of sparks) {
        const k = s.life / s.max, x = s.x - o.x, y = s.y - o.y;
        const tx = x - s.vx * 3, ty = y - s.vy * 3;
        g.moveTo(tx, ty).lineTo(x, y).stroke({width: 2.2, color: s.color, alpha: Math.min(1, k * 1.5), cap: 'round'});
        if (s.fork && k < 0.6) {
            // A tiny star where the spark bursts.
            for (let j = 0; j < 3; j++) {
                const a = j * 2.1 + s.max;
                g.moveTo(x, y).lineTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4);
            }
            g.stroke({width: 1.4, color: 0xf59e0b, alpha: k * 1.5});
        }
    }
};

export default {
    type: 'fuse',
    build: view => {
        view.parts.cord = view.art.addChild(new Graphics());
        view.parts.sparks = view.art.addChild(new Graphics());
        view.look.sparks = [];
        redraw(view);
    },
    /** Build mode: a cord moved or turned hangs anew. */
    idle: view => {
        if (view.look.pose !== poseOf(view.spec)) redraw(view);
        if (view.look.hit) view.hitArea = view.look.hit;
    },
    sync: (view, inst, dt = 1000 / 60) => {
        const {burnt, path} = inst.state;
        const key = burnt ? `${burnt.lo.toFixed(0)}|${burnt.hi.toFixed(0)}` : null;
        if (path !== view.look.path || key !== view.look.burnt) {
            view.look.path = path;
            view.look.burnt = key;
            drawFuse(view.parts.cord.clear(), path, burnt, inst.spec);
        }
        if (!burnt) return;
        // Sparkler fire at every tip that still burns; thrown sparks fly on and fade after it is out.
        const tips = fuseTips(inst).map(d => pathPoint(path, d));
        view.look.sparks = stepSparks(view.look.sparks ?? [], tips, Math.min(3, dt / (1000 / 60)));
        drawSparks(view.parts.sparks, view.look.sparks, tips, inst.spec);
    }
};

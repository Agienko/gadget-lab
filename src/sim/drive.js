import {getPart, normalizeSpec, rad} from "./parts.js";
import {PHYSICS_STEP_MS} from "../constants/constants.js";
import {solveCurrents, wiring} from "./circuit.js";

/**
 * Mechanical drive: gears and belts pass rotation from a motor to other parts.
 *
 * Every part with def.drive is one shaft that spins with some angular speed ω
 * (radians per 1/60 s, like matter-js; ω > 0 is clockwise on screen). Its axles
 * are points in local coordinates; each carries a belt pulley (radius PULLEY_R),
 * a gear also has a toothed rim (r):
 *   - two toothed rims mesh when the distance between their axles is the sum of
 *     their radii (± MESH_SNAP): the driven one spins the other way, slower when
 *     it is bigger (ω2 = −ω1 · r1 / r2). A motor has no teeth: it drives only by belt;
 *   - a toothed rack meshes with a gear whose axle stands over its teeth at the
 *     gear's radius (± MESH_SNAP): it slides along at the gear's rim speed. A rack's ω
 *     is its speed along its length (px per 1/60 s, + towards its local +x);
 *   - a belt joins the pulleys of two axles named in its spec (from / to, fromAxle /
 *     toAxle): same direction and speed, or the opposite direction when crossed.
 *     A belt stretches between BELT_MIN and its params.max; longer, it slips off.
 *
 * Only motors with current drive the network. When the connections disagree
 * (three gears in a ring, two motors pulling against each other) the whole
 * connected train jams and stops.
 *
 * drive:
 *   axles(params)     → [{x, y, r?}]   r: toothed rim radius (gears only)
 *   belt              true for the belt part
 *   rack(params)      → {half, pitchY}  a toothed rack: teeth along local x within ±half, rim line at y pitchY
 *   source(inst)      → ω the part drives with right now (0 when it does not drive)
 *   spin(inst, ω, sim)  called when the part's ω changes (optional)
 *   forecast(spec, specs) → state guessed from the layout for the build-mode arrows (optional)
 */

export const MESH_SNAP = 10;
/** Every axle carries the same belt pulley, so a belt never changes the speed. */
export const PULLEY_R = 14;
export const BELT_MIN = 60;
/** How close to an axle a tap must be to put a belt on it. */
export const AXLE_PICK = 45;
/** Arc length between neighbouring teeth: a gear of radius r has r / 5 teeth, so any two mesh. */
export const TOOTH_PITCH = 5;
export const toothCount = r => Math.round(r / TOOTH_PITCH);
/**
 * How fast a motor turns its belt pulley (radians per 1/60 s): it has a gearbox,
 * so gears and belts turn slowly enough to watch while its rubber wheel spins fast.
 */
export const MOTOR_OMEGA = 0.15;
/** How far a shaft turns in one physics step for ω. */
export const STEP_TURN = PHYSICS_STEP_MS / (1000 / 60);

const EPS = 1e-6;

const place = (spec, p) => {
    const a = rad(spec.angle ?? 0);
    const c = Math.cos(a), s = Math.sin(a);
    return {x: spec.x + p.x * c - p.y * s, y: spec.y + p.x * s + p.y * c};
};

export const isDriven = type => Boolean(getPart(type).drive);
export const isBelt = spec => Boolean(getPart(spec.type).drive?.belt);
export const isRack = spec => Boolean(getPart(spec.type).drive?.rack);

/** A point in a spec's own (unrotated) coordinates. */
const local = (spec, p) => {
    const a = rad(spec.angle ?? 0);
    const c = Math.cos(a), s = Math.sin(a);
    const dx = p.x - spec.x, dy = p.y - spec.y;
    return {x: dx * c + dy * s, y: -dx * s + dy * c};
};

/** Axles of a (non-belt) spec in board coordinates. */
export const axlesOf = rawSpec => {
    const spec = normalizeSpec(rawSpec);
    const drive = getPart(spec.type).drive;
    if (!drive || drive.belt) return [];
    return (drive.axles?.(spec.params) ?? []).map((a, index) => ({...a, ...place(spec, a), index}));
};

/** Every axle a belt can go on: [{id, index, x, y}]. */
export const allAxles = specs => specs.flatMap(s => axlesOf(s).map(a => ({id: s.id, index: a.index, x: a.x, y: a.y})));

/** The axle nearest to a point (within AXLE_PICK), or null. */
export const axleAt = (specs, p, except = null) => {
    let best = null, bestD = AXLE_PICK;
    for (const a of allAxles(specs)) {
        if (a.id === except) continue;
        const d = Math.hypot(a.x - p.x, a.y - p.y);
        if (d <= bestD) { best = a; bestD = d; }
    }
    return best;
};

const beltEnds = (belt, byId) => {
    const a = byId.get(belt.from) && axlesOf(byId.get(belt.from))[belt.fromAxle ?? 0];
    const b = byId.get(belt.to) && axlesOf(byId.get(belt.to))[belt.toAxle ?? 0];
    return a && b ? [a, b] : null;
};

/** Whether a belt between two points fits its stretch. */
export const beltFits = (len, params) => len >= BELT_MIN && len <= normalizeSpec({type: 'belt', params}).params.max;

/** Position, angle and length of a belt lying between its two axles (null when one is gone). */
export const beltGeometry = (belt, specs) => {
    const ends = beltEnds(belt, new Map(specs.map(s => [s.id, s])));
    if (!ends) return null;
    const [a, b] = ends;
    return {
        x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
        angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI,
        len: Math.hypot(b.x - a.x, b.y - a.y)
    };
};

/** Copies of the specs with every belt laid between its axles (belts whose part is missing are dropped). */
export const resolveBelts = specs => specs.flatMap(s => {
    if (!isBelt(s)) return [s];
    const g = beltGeometry(s, specs);
    return g ? [{...s, ...g}] : [];
});

/**
 * Connections in a layout (positions only, so it works in build mode too).
 * links: [{a, b, k, kind, at}] — ω(b) = k · ω(a); kind 'mesh' | 'belt'.
 */
export const gearing = rawSpecs => {
    const specs = resolveBelts(rawSpecs.filter(s => isDriven(s.type)));
    const shafts = specs.map(spec => ({id: spec.id, spec, axles: axlesOf(spec)}));
    const links = [];
    for (let i = 0; i < shafts.length; i++) {
        for (let j = i + 1; j < shafts.length; j++) {
            for (const p of shafts[i].axles) {
                for (const q of shafts[j].axles) {
                    if (!p.r || !q.r) continue;
                    const d = Math.hypot(q.x - p.x, q.y - p.y);
                    if (Math.abs(d - p.r - q.r) > MESH_SNAP) continue;
                    const t = p.r / (p.r + q.r);
                    links.push({a: shafts[i].id, b: shafts[j].id, k: -p.r / q.r, kind: 'mesh', p, q,
                        at: {x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t}});
                }
            }
        }
    }
    for (const rack of shafts.filter(sh => isRack(sh.spec))) {
        const {half, pitchY} = getPart(rack.spec.type).drive.rack(rack.spec.params);
        for (const sh of shafts) {
            for (const p of sh.axles) {
                if (!p.r) continue;
                const l = local(rack.spec, p);
                if (Math.abs(l.y - (pitchY - p.r)) > MESH_SNAP || Math.abs(l.x) > half) continue;
                links.push({a: sh.id, b: rack.id, k: -p.r, kind: 'mesh', rack: true, p, lx: l.x, half,
                    at: place(rack.spec, {x: l.x, y: pitchY})});
            }
        }
    }
    for (const belt of specs.filter(isBelt)) {
        if (belt.from === belt.to || !beltFits(belt.len, belt.params)) continue;
        links.push({a: belt.from, b: belt.id, k: 1, kind: 'belt'});
        links.push({a: belt.id, b: belt.to, k: belt.cross ? -1 : 1, kind: 'belt'});
    }
    return {shafts, links};
};

/** Build-mode dots where gears mesh. */
export const driveMarkers = specs => gearing(specs).links.filter(l => l.kind === 'mesh').map(l => ({...l.at, connected: true}));

/**
 * Starting angles of toothed gears so that the teeth of meshing gears fall into
 * each other's gaps. wired: from gearing(). Returns Map id → angle.
 */
export const gearPhases = ({shafts, links}) => {
    const phase = new Map();
    const toothed = links.filter(l => l.kind === 'mesh' && !l.rack);
    const s = TOOTH_PITCH * 2 * Math.PI;
    const spread = start => {
        const queue = [start];
        while (queue.length) {
            const id = queue.shift();
            for (const l of toothed) {
                const fwd = l.a === id, other = fwd ? l.b : l.a;
                if ((!fwd && l.b !== id) || phase.has(other)) continue;
                const [p, q] = fwd ? [l.p, l.q] : [l.q, l.p];
                const phi = Math.atan2(q.y - p.y, q.x - p.x);
                // Rolling contact: a tooth of one opposite a gap of the other.
                phase.set(other, phi + Math.PI + (s / 2 - p.r * (phase.get(id) - phi)) / q.r);
                queue.push(other);
            }
        }
    };
    // A gear on a rack starts with a tooth in a gap of the rack (the rack's teeth are at x = m·s;
    // turning the gear forward moves its bottom towards the rack's −x).
    for (const l of links.filter(l => l.rack)) {
        if (phase.has(l.a)) continue;
        const rack = shafts.find(sh => sh.id === l.b).spec;
        const gap = (Math.floor(l.lx / s) + 0.5) * s;
        phase.set(l.a, rad(rack.angle ?? 0) + Math.PI / 2 + (l.lx - gap) / l.p.r);
        spread(l.a);
    }
    for (const shaft of shafts) {
        if (phase.has(shaft.id) || !shaft.axles.some(a => a.r)) continue;
        phase.set(shaft.id, 0);
        spread(shaft.id);
    }
    return phase;
};

/**
 * ω of every shaft for given source speeds. sourceOf(id) → ω or 0.
 * Returns Map id → {omega, jammed}.
 */
export const solveDrive = ({shafts, links}, sourceOf) => {
    const adj = new Map(shafts.map(s => [s.id, []]));
    for (const l of links) {
        adj.get(l.a)?.push({to: l.b, k: l.k});
        adj.get(l.b)?.push({to: l.a, k: 1 / l.k});
    }
    const result = new Map();
    for (const shaft of shafts) {
        if (result.has(shaft.id)) continue;
        // Collect the connected train and spread ω from its first motor.
        const train = [shaft.id];
        const seen = new Set(train);
        for (let i = 0; i < train.length; i++) {
            for (const {to} of adj.get(train[i])) if (!seen.has(to)) { seen.add(to); train.push(to); }
        }
        const omega = new Map();
        let jammed = false;
        const start = train.find(id => sourceOf(id));
        if (start !== undefined) {
            omega.set(start, sourceOf(start));
            const queue = [start];
            while (queue.length && !jammed) {
                const id = queue.shift();
                for (const {to, k} of adj.get(id)) {
                    const w = omega.get(id) * k;
                    if (!omega.has(to)) { omega.set(to, w); queue.push(to); }
                    else if (Math.abs(omega.get(to) - w) > EPS * Math.max(1, Math.abs(w))) jammed = true;
                }
            }
            for (const id of train) {
                const s = sourceOf(id);
                if (s && Math.abs(omega.get(id) - s) > EPS) jammed = true;
            }
        }
        for (const id of train) result.set(id, {omega: jammed ? 0 : omega.get(id) ?? 0, jammed});
    }
    return result;
};

/**
 * Build mode: which way everything will turn once the machine starts (motors get
 * current as the wires are laid now, switches as set). Returns
 * [{id, x, y, r, omega, jammed}] for every axle of a part that will turn or jam,
 * [{id, x, y, rack: {ux, uy, len}, omega, jammed}] for a rack (u: its direction).
 */
export const driveForecast = specs => {
    const all = specs.map(normalizeSpec);
    const wired = wiring(all);
    const defs = new Map(all.map(s => [s.id, getPart(s.type)]));
    // Generators and solar panels give nothing before the machine runs.
    const currents = solveCurrents(wired, defs, id => Boolean(all.find(s => s.id === id).params.on), () => false);
    const gear = gearing(all);
    const byId = new Map(all.map(s => [s.id, s]));
    const solved = solveDrive(gear, id => {
        const spec = byId.get(id);
        const source = defs.get(id).drive.source;
        const forecast = defs.get(id).drive.forecast?.(spec, all) ?? {};
        return source ? source({spec, state: {powered: (currents.get(id) ?? 0) > 0.2, ...forecast}}) : 0;
    });
    const out = [];
    for (const shaft of gear.shafts) {
        const {omega, jammed} = solved.get(shaft.id);
        if (!omega && !jammed) continue;
        for (const a of shaft.axles) out.push({id: shaft.id, x: a.x, y: a.y, r: a.r ? a.r + 16 : PULLEY_R + 16, omega, jammed});
        if (isRack(shaft.spec)) {
            const a = rad(shaft.spec.angle);
            out.push({id: shaft.id, ...place(shaft.spec, {x: 0, y: 32}), rack: {ux: Math.cos(a), uy: Math.sin(a), len: shaft.spec.params.len}, omega, jammed});
        }
    }
    return out;
};

/** The drive network of one run. update() is called before every physics step. */
export class Drive {
    constructor(instances) {
        this.parts = instances.filter(inst => inst.def.drive);
        this.byId = new Map(this.parts.map(inst => [inst.id, inst]));
        this.wired = gearing(this.parts.map(inst => inst.spec));
        this.sources = this.parts.filter(inst => inst.def.drive.source);
        this.key = null;
        const phases = gearPhases(this.wired);
        // A rack slides until it runs out of teeth under the gear that drives it.
        for (const l of this.wired.links.filter(l => l.rack)) {
            const rack = this.byId.get(l.b);
            rack.state.range ??= [l.lx - l.half, l.lx + l.half];
        }
        // Shafts joined by gears and belts form one train.
        const train = new Map(this.parts.map(inst => [inst.id, inst.id]));
        const root = id => (train.get(id) === id ? id : root(train.get(id)));
        for (const l of this.wired.links) if (train.has(l.a) && train.has(l.b)) train.set(root(l.a), root(l.b));
        for (const inst of this.parts) {
            inst.state.train = root(inst.id);
            inst.state.omega = 0;
            inst.state.jammed = false;
            inst.state.turn = phases.get(inst.id) ?? 0;
        }
    }

    update(sim) {
        if (!this.parts.length) return;
        const key = this.sources.map(inst => (inst.removed ? 0 : inst.def.drive.source(inst))).join(',');
        if (key !== this.key) {
            this.key = key;
            const solved = solveDrive(this.wired, id => {
                const inst = this.byId.get(id);
                return inst.def.drive.source && !inst.removed ? inst.def.drive.source(inst) : 0;
            });
            for (const inst of this.parts) {
                const {omega, jammed} = solved.get(inst.id) ?? {omega: 0, jammed: false};
                const changed = omega !== inst.state.omega || jammed !== inst.state.jammed;
                inst.state.omega = omega;
                inst.state.jammed = jammed;
                if (changed) inst.def.drive.spin?.(inst, omega, sim);
            }
        }
        for (const inst of this.parts) inst.state.turn += inst.state.omega * STEP_TURN;
    }
}

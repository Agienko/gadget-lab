import {getPart, normalizeSpec, rad} from "./parts.js";

/**
 * Electricity: a current flows only around a closed loop, from the battery's +
 * through the parts and back to its −.
 *
 * An electric part (def.electric) has contacts: points in local coordinates,
 * each on a pole (0 by default). A wire (electric.wire) has none: it is put on
 * two contacts of other parts by tapping them (spec from / fromPole, to / toPole,
 * see src/sim/links.js) and joins exactly those two. Two parts are also joined
 * where a contact of one comes within CONTACT_SNAP of a contact of the other.
 * Many wires may go on one contact.
 *
 * Under the hood it is a tiny resistor network solved with Kirchhoff's laws:
 * every link and every closed switch is a near-zero resistance, a load (bulb,
 * motor, magnet) is a resistance between its two poles, a battery is a voltage
 * with a small inner resistance. A part "has current" when the current through
 * it is above CURRENT_ON. So a lamp in an open loop stays dark, two lamps in a
 * row both shine, and a wire straight from + to − (a short circuit) steals all
 * the current, so nothing else works.
 *
 * electric:
 *   contacts(params)      → [{a: {x, y}, b?: {x, y}, pole?}]   (b: segment end)
 *   wire                  true for the wire: no contacts of its own, joins its two ends
 *   source                {plus, minus, active?}: poles of a source of current; active(inst) for
 *                         sources that work only sometimes (generator turning, solar panel in light)
 *   load                  true for parts that use current (two poles: 0 and 1)
 *   closed(inst)          for switches: whether poles 0 and 1 are joined
 *   power(inst, on, sim)  called when the part gets or loses current (optional)
 */

export const CONTACT_SNAP = 22;

const place = (spec, p) => {
    const a = rad(spec.angle ?? 0);
    const c = Math.cos(a), s = Math.sin(a);
    return {x: spec.x + p.x * c - p.y * s, y: spec.y + p.x * s + p.y * c};
};

const pointSegment = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
    return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
};

const touches = (c1, c2) =>
    pointSegment(c1.a, c2.a, c2.b) <= CONTACT_SNAP || pointSegment(c1.b, c2.a, c2.b) <= CONTACT_SNAP ||
    pointSegment(c2.a, c1.a, c1.b) <= CONTACT_SNAP || pointSegment(c2.b, c1.a, c1.b) <= CONTACT_SNAP;

export const isElectric = type => Boolean(getPart(type).electric);
export const isWire = spec => Boolean(getPart(spec.type).electric?.wire);

/** Contacts of a spec in board coordinates. */
export const contactsOf = rawSpec => {
    const spec = normalizeSpec(rawSpec);
    const electric = getPart(spec.type).electric;
    if (!electric) return [];
    return electric.contacts(spec.params).map(c => ({
        pole: c.pole ?? 0,
        a: place(spec, c.a),
        b: place(spec, c.b ?? c.a)
    }));
};

/** Where a wire can go on a part: its contact points in board coordinates, by pole (empty for a wire). */
export const terminalsOf = rawSpec => {
    const out = [];
    for (const c of contactsOf(rawSpec)) out[c.pole] ??= c.a;
    return out;
};

const node = (id, pole) => `${id}#${pole}`;

/** The two pole nodes a wire joins, or null while one of its parts is missing. */
const wireNodes = (wire, byId) => {
    const ok = (id, pole) => byId.has(id) && terminalsOf(byId.get(id))[pole ?? 0];
    if (!ok(wire.from, wire.fromPole) || !ok(wire.to, wire.toPole)) return null;
    return [node(wire.from, wire.fromPole ?? 0), node(wire.to, wire.toPole ?? 0)];
};

/**
 * Which contacts touch in a layout of specs (only positions matter, so this
 * works in build mode too). Returns the electric parts with their contacts and
 * the links between poles of different parts.
 */
export const wiring = specs => {
    const parts = specs.filter(s => isElectric(s.type)).map(spec => ({id: spec.id, contacts: contactsOf(spec)}));
    const links = [];
    const byId = new Map(specs.map(s => [s.id, s]));
    for (const wire of specs.filter(isWire)) {
        const ends = wireNodes(wire, byId);
        if (ends) for (const end of ends) links.push([node(wire.id, 0), end]);
    }
    for (let i = 0; i < parts.length; i++) {
        for (let j = i + 1; j < parts.length; j++) {
            for (const c1 of parts[i].contacts) {
                for (const c2 of parts[j].contacts) {
                    if (touches(c1, c2)) links.push([node(parts[i].id, c1.pole), node(parts[j].id, c2.pole)]);
                }
            }
        }
    }
    return {parts, links};
};

/**
 * Contact points for the build-mode overlay: each one is "connected" when a
 * wire is put on it or it touches a contact of another part.
 */
export const contactMarkers = specs => {
    const {parts} = wiring(specs);
    const byId = new Map(specs.map(s => [s.id, s]));
    const wired = new Set(specs.filter(isWire).flatMap(w => wireNodes(w, byId) ?? []));
    const markers = [];
    for (const part of parts) {
        for (const c of part.contacts) {
            const ends = c.a.x === c.b.x && c.a.y === c.b.y ? [c.a] : [c.a, c.b];
            for (const p of ends) {
                const connected = wired.has(node(part.id, c.pole)) || parts.some(other => other !== part &&
                    other.contacts.some(o => pointSegment(p, o.a, o.b) <= CONTACT_SNAP));
                markers.push({x: p.x, y: p.y, connected});
            }
        }
    }
    return markers;
};

const LINK_G = 1000;       // conductance of a touching contact or a closed switch
const LOAD_G = 1;          // conductance of a bulb, motor or magnet
const BATTERY_V = 1;
const BATTERY_R = 0.05;    // inner resistance: a short circuit drains the battery
const LEAK_G = 1e-6;       // ties floating pieces to 0 V so the equations always solve
export const CURRENT_ON = 0.2;

/** Solve G·v = i (small dense system, Gaussian elimination with pivoting). */
const solveLinear = (G, rhs) => {
    const n = rhs.length;
    for (let c = 0; c < n; c++) {
        let pivot = c;
        for (let r = c + 1; r < n; r++) if (Math.abs(G[r][c]) > Math.abs(G[pivot][c])) pivot = r;
        [G[c], G[pivot]] = [G[pivot], G[c]];
        [rhs[c], rhs[pivot]] = [rhs[pivot], rhs[c]];
        for (let r = c + 1; r < n; r++) {
            const k = G[r][c] / G[c][c];
            if (!k) continue;
            for (let j = c; j < n; j++) G[r][j] -= k * G[c][j];
            rhs[r] -= k * rhs[c];
        }
    }
    const v = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) {
        let sum = rhs[r];
        for (let j = r + 1; j < n; j++) sum -= G[r][j] * v[j];
        v[r] = sum / G[r][r];
    }
    return v;
};

/**
 * Current through every electric part for a layout and the switch states.
 * closedOf(id) → whether a switch-like part is closed. Returns Map id → current.
 */
export const solveCurrents = (wired, defs, closedOf, activeOf = () => true) => {
    const on = id => {
        const source = defs.get(id).electric.source;
        return Boolean(source) && (!source.active || activeOf(id));
    };
    const index = new Map();
    const poleCount = new Map();
    for (const part of wired.parts) {
        const count = Math.max(1, ...part.contacts.map(c => c.pole + 1));
        poleCount.set(part.id, count);
        for (let p = 0; p < count; p++) index.set(node(part.id, p), index.size);
    }
    const n = index.size;
    const G = Array.from({length: n}, () => new Array(n).fill(0));
    const rhs = new Array(n).fill(0);
    for (let i = 0; i < n; i++) G[i][i] = LEAK_G;
    const conduct = (a, b, g) => {
        G[a][a] += g; G[b][b] += g; G[a][b] -= g; G[b][a] -= g;
    };
    const edges = []; // [part id, node a, node b, conductance] for parts that pass current inside
    for (const [a, b] of wired.links) conduct(index.get(a), index.get(b), LINK_G);
    for (const part of wired.parts) {
        const e = defs.get(part.id).electric;
        const a = index.get(node(part.id, 0)), b = index.get(node(part.id, 1));
        if (e.source) {
            if (!on(part.id)) continue;
            const plus = index.get(node(part.id, e.source.plus)), minus = index.get(node(part.id, e.source.minus));
            conduct(plus, minus, 1 / BATTERY_R);
            rhs[plus] += BATTERY_V / BATTERY_R;
            rhs[minus] -= BATTERY_V / BATTERY_R;
        } else if (e.load) {
            conduct(a, b, LOAD_G);
            edges.push([part.id, a, b, LOAD_G]);
        } else if (e.closed && closedOf(part.id)) {
            conduct(a, b, LINK_G);
            edges.push([part.id, a, b, LINK_G]);
        }
    }
    const v = n ? solveLinear(G, rhs) : [];
    const currents = new Map(wired.parts.map(p => [p.id, 0]));
    for (const [id, a, b, g] of edges) currents.set(id, Math.abs(v[a] - v[b]) * g);
    for (const part of wired.parts) {
        const e = defs.get(part.id).electric;
        if (e.source) {
            if (!on(part.id)) continue;
            const plus = index.get(node(part.id, e.source.plus)), minus = index.get(node(part.id, e.source.minus));
            currents.set(part.id, Math.abs(BATTERY_V - (v[plus] - v[minus])) / BATTERY_R);
        } else if (poleCount.get(part.id) === 1) {
            // A wire: what flows in through its contacts also flows out, so half the sum passes along it.
            const self = index.get(node(part.id, 0));
            let sum = 0;
            for (const [a, b] of wired.links) {
                if (a === node(part.id, 0)) sum += Math.abs(v[self] - v[index.get(b)]) * LINK_G;
                else if (b === node(part.id, 0)) sum += Math.abs(v[self] - v[index.get(a)]) * LINK_G;
            }
            currents.set(part.id, sum / 2);
        }
    }
    return currents;
};

/** The electric network of one run. update() is called before every physics step. */
export class Circuit {
    constructor(instances) {
        this.parts = instances.filter(inst => inst.def.electric);
        this.defs = new Map(this.parts.map(inst => [inst.id, inst.def]));
        this.wired = wiring(this.parts.map(inst => inst.spec));
        this.switches = this.parts.filter(inst => inst.def.electric.closed);
        this.sources = this.parts.filter(inst => inst.def.electric.source?.active);
        this.key = null;
        for (const inst of this.parts) inst.state.powered = false;
        // Parts joined by contacts form one network (a solar panel is not lit by a bulb it feeds itself).
        const group = new Map(this.parts.map(inst => [inst.id, inst.id]));
        const root = id => (group.get(id) === id ? id : root(group.get(id)));
        for (const [a, b] of this.wired.links) group.set(root(a.split('#')[0]), root(b.split('#')[0]));
        for (const inst of this.parts) inst.state.circuitGroup = root(inst.id);
    }

    update(sim) {
        if (!this.parts.length) return;
        // Re-solve only when a switch changed (everything electric stays in place).
        const key = this.switches.map(inst => (inst.def.electric.closed(inst) ? 1 : 0)).join('') + '|' +
            this.sources.map(inst => (!inst.removed && inst.def.electric.source.active(inst) ? 1 : 0)).join('');
        if (key === this.key) return;
        this.key = key;
        const byId = new Map(this.parts.map(inst => [inst.id, inst]));
        const currents = solveCurrents(this.wired, this.defs,
            id => byId.get(id).def.electric.closed(byId.get(id)),
            id => !byId.get(id).removed && byId.get(id).def.electric.source.active(byId.get(id)));
        for (const inst of this.parts) {
            inst.state.current = currents.get(inst.id);
            const on = inst.state.current > CURRENT_ON && !inst.removed;
            if (on === inst.state.powered) continue;
            inst.state.powered = on;
            inst.def.electric.power?.(inst, on, sim);
            sim.emit('power', {inst, on});
        }
    }
}

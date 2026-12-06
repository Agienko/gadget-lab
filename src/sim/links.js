import {getPart, normalizeSpec} from "./parts.js";

/**
 * Linked parts: a belt or a wire is not placed by x / y. It hangs between two
 * points of other parts named in its spec: from / to (part ids) and the point's
 * index on that part (fromAxle / toAxle for a belt, fromPole / toPole for a wire).
 * Its position, angle and length (len) follow those points.
 *
 * def.link:
 *   points(spec)      → [{x, y}] in board coordinates, by index (null for a missing index):
 *                       where the linked part can be attached on another part
 *   pointsFrom        instead of points: the name of a def function of the other parts that
 *                     gives them, def[pointsFrom](spec) (a fuse cord: 'firePoints')
 *   keys              ['fromAxle', 'toAxle'] — spec keys holding the point indexes
 *   fits(len, params) → whether it stretches that far
 *   pick              how close to a point a tap must be to attach to it
 *   exclusive         true: a point holds one such part at most (one wire per contact)
 */

export const isLinked = spec => Boolean(getPart(spec.type).link) &&
    // Older fuses and ropes were placed at x/y and their inventory variants used params.len.
    !((spec.type === 'fuse' || spec.type === 'rope') && spec.from === undefined && spec.to === undefined &&
        ((Number.isFinite(spec.x) && Number.isFinite(spec.y)) || Number.isFinite(spec.params?.len)));

const linkOf = spec => getPart(spec.type).link;

/** Where a link of this kind can be attached on a part (board coordinates, by index). */
const pointsOn = (link, spec) => {
    if (link.points) return link.points(spec);
    const of = getPart(spec.type)[link.pointsFrom];
    return of ? of(normalizeSpec(spec)) : [];
};

const pointKey = (id, index) => `${id}#${index ?? 0}`;

/** Points taken by parts of an exclusive link type (a contact with a wire on it): Set of 'id#index'. */
export const busyPoints = (type, specs) => {
    const [fromKey, toKey] = getPart(type).link.keys;
    const busy = new Set();
    for (const s of specs) {
        if (s.type !== type) continue;
        busy.add(pointKey(s.from, s[fromKey]));
        busy.add(pointKey(s.to, s[toKey]));
    }
    return busy;
};

/**
 * Every point a linked part of this type can go on: [{id, index, x, y}].
 * For an exclusive type only the free ones, unless all = true.
 */
export const linkPoints = (type, specs, {all = false} = {}) => {
    const link = getPart(type).link;
    const busy = link.exclusive && !all ? busyPoints(type, specs) : new Set();
    return specs.flatMap(s => (isLinked(s) ? [] : pointsOn(link, s).flatMap((p, index) =>
        (p && !busy.has(pointKey(s.id, index)) ? [{id: s.id, index, x: p.x, y: p.y}] : []))));
};

/** The point nearest to p within the link's pick radius (except on part `except`), or null. */
export const linkPointAt = (type, specs, p, except = null, options = {}) => {
    let best = null, bestD = getPart(type).link.pick;
    for (const a of linkPoints(type, specs, options)) {
        if (a.id === except) continue;
        const d = Math.hypot(a.x - p.x, a.y - p.y);
        if (d <= bestD) { best = a; bestD = d; }
    }
    return best;
};

/** The two points a linked spec is attached to (null when a part is gone). */
export const linkEnds = (spec, byId) => {
    const link = linkOf(spec);
    const [fromKey, toKey] = link.keys;
    const from = byId.get(spec.from), to = byId.get(spec.to);
    const fromIndex = spec[fromKey] ?? 0, toIndex = spec[toKey] ?? 0;
    if (!from || !to || (from === to && fromIndex === toIndex)) return null;
    const pointAt = (part, index) => {
        if (!Number.isInteger(index)) return null;
        const point = pointsOn(link, part)[index];
        return point && Number.isFinite(point.x) && Number.isFinite(point.y) ? point : null;
    };
    const a = pointAt(from, fromIndex);
    const b = pointAt(to, toIndex);
    return a && b ? [a, b] : null;
};

/** Position, angle and length of a linked spec between its two points (null when one is gone). */
export const linkGeometry = (spec, specs) => {
    const ends = linkEnds(spec, new Map(specs.map(s => [s.id, s])));
    if (!ends) return null;
    const [a, b] = ends;
    return {
        x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
        angle: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI,
        len: Math.hypot(b.x - a.x, b.y - a.y)
    };
};

export const linkFits = spec => linkOf(spec).fits(spec.len ?? 0, normalizeSpec(spec).params);

/** Copies of the specs with links laid between their points (missing endpoints are dropped). */
export const resolveLinks = specs => specs.flatMap(s => {
    if (!isLinked(s)) return [s];
    const g = linkGeometry(s, specs);
    return g ? [{...s, ...g}] : [];
});

/** What a linked spec is attached to, for saving (its position follows from that). */
export const linkRefs = spec => {
    if (!isLinked(spec)) return {};
    const [fromKey, toKey] = linkOf(spec).keys;
    const out = {from: spec.from, to: spec.to};
    if (spec[fromKey]) out[fromKey] = spec[fromKey];
    if (spec[toKey]) out[toKey] = spec[toKey];
    if (spec.cross) out.cross = true;
    return out;
};

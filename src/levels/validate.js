import {getPart, PARTS} from "../sim/parts.js";
import {insideWorld} from "../sim/placement.js";
import {isLinked, linkFits, linkGeometry} from "../sim/links.js";
import {VALIDATE as V} from "../i18n/index.js";

const linkError = (part, specs) => {
    const name = V.links[part.type] ?? V.link;
    const geometry = linkGeometry(part, specs);
    if (!geometry) return V.badPoints(name, part.id);
    if (!linkFits({...part, ...geometry})) return V.tooFar(name, part.id);
    return null;
};

/** Points that hold more than one part of an exclusive link type (two wires on one contact): ['bat#0', ...]. */
export const crowdedPoints = specs => {
    const seen = new Set(), crowded = new Set();
    for (const s of specs) {
        const link = PARTS[s.type] && getPart(s.type).link;
        if (!link?.exclusive) continue;
        for (const [id, key] of [[s.from, link.keys[0]], [s.to, link.keys[1]]]) {
            const point = `${s.type}:${id}#${s[key] ?? 0}`;
            if (seen.has(point)) crowded.add(point.split(':')[1]);
            seen.add(point);
        }
    }
    return [...crowded];
};

/** Returns a list of problems (empty when the level is fine). */
export const validateLevel = level => {
    const errors = [];
    if (!level || typeof level !== 'object') return [V.notLevel];
    if (!level.id) errors.push(V.noId);
    if (!level.name) errors.push(V.noName);
    if (!Array.isArray(level.parts)) return [...errors, V.noParts];
    const ids = new Set();
    const known = level.parts.filter(part => PARTS[part.type]);
    for (const part of level.parts) {
        if (!PARTS[part.type]) errors.push(V.unknownPart(part.type));
        else if (isLinked(part)) {
            const error = linkError(part, known);
            if (error) errors.push(error);
        } else if (!insideWorld(part)) errors.push(V.outside(part.id));
        if (!part.id) errors.push(V.noPartId(part.type));
        if (ids.has(part.id)) errors.push(V.duplicateId(part.id));
        ids.add(part.id);
    }
    for (const point of crowdedPoints(level.parts)) errors.push(V.crowded(point));
    if (Array.isArray(level.solution)) {
        const solution = level.solution.map((part, i) => ({id: `sol${i}`, ...part})).filter(part => PARTS[part.type]);
        const all = [...known, ...solution];
        for (const part of solution.filter(isLinked)) {
            const error = linkError(part, all);
            if (error) errors.push(V.solution(error));
        }
    }
    for (const item of level.inventory ?? []) {
        if (!PARTS[item.type]) errors.push(V.unknownItem(item.type));
        if (!(item.count > 0)) errors.push(V.badCount(item.type));
    }
    // A basket is always a goal; a part with a goal param (lamp, bulb, button) only when it is set.
    const hasGoal = level.parts.some(p => PARTS[p.type]?.tags.includes('goal') || (p.params?.goal && 'goal' in (PARTS[p.type]?.defaults ?? {})));
    if (!hasGoal) errors.push(V.noGoal);
    return errors;
};

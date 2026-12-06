import Matter from 'matter-js';
import {WORLD_HEIGHT, WORLD_WIDTH} from "../constants/constants.js";
import {instantiate} from "./parts.js";
import {isLinked} from "./links.js";

const {Collision} = Matter;

const solidParts = inst => inst.bodies
    .filter(b => !b.isSensor)
    .flatMap(b => b.parts.length > 1 ? b.parts.slice(1) : [b]);

const boundsOverlap = (a, b) =>
    a.min.x < b.max.x && a.max.x > b.min.x && a.min.y < b.max.y && a.max.y > b.min.y;

/** Is the spec fully inside the board? (A belt or a wire is where the parts it hangs on are.) */
export const insideWorld = spec => {
    if (isLinked(spec)) return true;
    if (!Number.isFinite(spec.x) || !Number.isFinite(spec.y)) return false;
    const inst = instantiate(spec);
    return inst.bodies.every(b =>
        b.bounds.min.x >= 0 && b.bounds.max.x <= WORLD_WIDTH &&
        b.bounds.min.y >= 0 && b.bounds.max.y <= WORLD_HEIGHT);
};

/** Ids of specs whose solid bodies overlap the given spec. */
export const findOverlaps = (spec, others) => {
    const a = solidParts(instantiate(spec));
    const hits = [];
    for (const other of others) {
        if (other.id === spec.id) continue;
        const b = solidParts(instantiate(other));
        const hit = a.some(pa => b.some(pb => boundsOverlap(pa.bounds, pb.bounds) && Collision.collides(pa, pb)?.collided));
        if (hit) hits.push(other.id);
    }
    return hits;
};

export const canPlace = (spec, others) => insideWorld(spec) && findOverlaps(spec, others).length === 0;

/** Shift a spec so that it lies inside the board (forgiving drops near the edges). */
export const clampInside = spec => {
    const inst = instantiate(spec);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const b of inst.bodies) {
        minX = Math.min(minX, b.bounds.min.x);
        minY = Math.min(minY, b.bounds.min.y);
        maxX = Math.max(maxX, b.bounds.max.x);
        maxY = Math.max(maxY, b.bounds.max.y);
    }
    let dx = 0, dy = 0;
    if (minX < 0) dx = -minX;
    else if (maxX > WORLD_WIDTH) dx = WORLD_WIDTH - maxX;
    if (minY < 0) dy = -minY;
    else if (maxY > WORLD_HEIGHT) dy = WORLD_HEIGHT - maxY;
    return {x: spec.x + Math.ceil(Math.abs(dx)) * Math.sign(dx), y: spec.y + Math.ceil(Math.abs(dy)) * Math.sign(dy)};
};

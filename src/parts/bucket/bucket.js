import {Body, isActiveBody, rad, rect, Vector} from "../shared/physics.js";

export const BUCKET_W = 160;
export const BUCKET_H = 110;
export const BUCKET_T = 12;

export const makeBucket = (x, floorY) => {
    const opts = {friction: 0.75};
    const sideX = (BUCKET_W - BUCKET_T) / 2;
    const sideY = floorY - (BUCKET_H - BUCKET_T) / 2;
    const floor = rect(x, floorY, BUCKET_W, BUCKET_T, opts);
    const left = rect(x - sideX, sideY, BUCKET_T, BUCKET_H, opts);
    const right = rect(x + sideX, sideY, BUCKET_T, BUCKET_H, opts);
    return Body.create({parts: [floor, left, right], friction: 0.75, frictionAir: 0.01});
};

export const bucketFloor = bucket => bucket.parts[1].position;

/** The contents keep their own bodies, so their weight can also leave the bucket. */
export const bucketLoad = (bucket, bodies) => {
    const floor = bucketFloor(bucket);
    let load = 0;
    for (const body of bodies) {
        if (body === bucket || !isActiveBody(body) || !body.plugin.inst?.def.tags.includes('dynamic')) continue;
        const local = Vector.rotate(Vector.sub(body.position, floor), -bucket.angle);
        if (Math.abs(local.x) < BUCKET_W / 2 - BUCKET_T &&
            local.y > -BUCKET_H + BUCKET_T / 2 && local.y < -BUCKET_T / 2) load += body.mass;
    }
    return load;
};

export default {
    type: 'bucket',
    tags: ['bucket', 'dynamic'],
    dynamic: true,
    rotatable: true,
    defaults: {},
    size: () => ({w: BUCKET_W, h: BUCKET_H}),
    // The two rim corners: a rope on one carries the bucket (tilted, like a pail on a hook).
    tiePoints: spec => {
        const a = rad(spec.angle ?? 0), cos = Math.cos(a), sin = Math.sin(a);
        const rim = (dx, dy) => ({x: spec.x + dx * cos - dy * sin, y: spec.y + dx * sin + dy * cos});
        return [rim(-(BUCKET_W - BUCKET_T) / 2, -BUCKET_H / 2), rim((BUCKET_W - BUCKET_T) / 2, -BUCKET_H / 2)];
    },
    create: spec => {
        const bucket = makeBucket(spec.x, spec.y + (BUCKET_H - BUCKET_T) / 2);
        Body.rotate(bucket, rad(spec.angle ?? 0), {x: spec.x, y: spec.y});
        return {body: bucket, bodies: [bucket]};
    }
};

import {make} from "../shared/draw.js";
import {BUCKET_H, BUCKET_T, BUCKET_W, bucketFloor} from "./bucket.js";

export const drawBucket = g => {
    const x = -BUCKET_W / 2, y = -BUCKET_H + BUCKET_T / 2;
    const metal = 0x38bdf8, edge = 0x075985, shine = 0xbae6fd;
    g.roundRect(x, y, BUCKET_W, BUCKET_H, 8).fill({color: metal, alpha: 0.16});
    g.roundRect(x, -BUCKET_T / 2, BUCKET_W, BUCKET_T, 5).fill(metal).stroke({width: 3, color: edge});
    for (const side of [x, -x - BUCKET_T]) {
        g.roundRect(side, y, BUCKET_T, BUCKET_H, 5).fill(metal).stroke({width: 3, color: edge});
        g.circle(side + BUCKET_T / 2, y + 9, 3).fill(shine);
    }
};

export default {
    type: 'bucket',
    followBody: false,
    build: view => {
        const bucket = view.art.addChild(make(drawBucket));
        bucket.y = (BUCKET_H - BUCKET_T) / 2;
    },
    sync: (view, inst) => {
        const floor = bucketFloor(inst.body);
        const offset = (BUCKET_H - BUCKET_T) / 2;
        view.position.set(floor.x + Math.sin(inst.body.angle) * offset, floor.y - Math.cos(inst.body.angle) * offset);
        view.rotation = inst.body.angle;
    }
};

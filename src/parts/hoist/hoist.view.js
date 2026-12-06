import {Graphics} from "pixi.js";
import {BUCKET_W} from "../bucket/bucket.js";
import {drawBucket} from "../bucket/bucket.view.js";
import {make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {BEAM_H, HOIST_SPAN, HOIST_WHEEL_R, hoistBuckets, hoistLocal, PAN_BRIDLE, PAN_FLOOR_H, PAN_LIP_H, PAN_W} from "./hoist.js";

const ROPE = 0xc08a4a, ROPE_DARK = 0x7c4a1e;
const R = HOIST_WHEEL_R;

const drawBeam = (g, beamY) => {
    const w = HOIST_SPAN + 2 * R + 20;
    g.roundRect(-w / 2, beamY - BEAM_H / 2, w, BEAM_H, 8).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
    g.roundRect(-w / 2 + 6, beamY - BEAM_H / 2 + 4, w - 12, 4, 2).fill({color: STEEL_LIGHT, alpha: 0.8});
};

const drawWheel = g => {
    g.circle(0, 0, R).fill(0xf59e0b).stroke({width: 4, color: 0xb45309});
    g.moveTo(-R + 6, 0).lineTo(R - 6, 0).stroke({width: 4, color: 0xb45309});
    g.moveTo(0, -R + 6).lineTo(0, R - 6).stroke({width: 4, color: 0xb45309});
    g.circle(0, 0, 6).fill(STEEL_DARK);
};

/** A pan drawn around its floor centre; the bridle meets at the rope's tie point. */
const drawPan = g => {
    const f = PAN_FLOOR_H;
    g.moveTo(-PAN_W / 2 + 5, -PAN_LIP_H).lineTo(0, -PAN_BRIDLE).lineTo(PAN_W / 2 - 5, -PAN_LIP_H)
        .stroke({width: 3, color: STEEL_DARK});
    g.roundRect(-PAN_W / 2, -f / 2, PAN_W, f, 4).fill(0x22c55e).stroke({width: 3, color: 0x15803d});
    g.roundRect(-PAN_W / 2, -PAN_LIP_H, 10, PAN_LIP_H, 4).fill(0x22c55e).stroke({width: 3, color: 0x15803d});
    g.roundRect(PAN_W / 2 - 10, -PAN_LIP_H, 10, PAN_LIP_H, 4).fill(0x22c55e).stroke({width: 3, color: 0x15803d});
    g.circle(0, -PAN_BRIDLE, 5).fill(STEEL_DARK);
};

const drawBucketEnd = g => {
    drawBucket(g);
    const handleX = BUCKET_W / 2 - 6;
    g.moveTo(-handleX, -42).quadraticCurveTo(-handleX / 2, -PAN_BRIDLE, 0, -PAN_BRIDLE)
        .quadraticCurveTo(handleX / 2, -PAN_BRIDLE, handleX, -42)
        .stroke({width: 3, color: STEEL_DARK, alpha: 0.65});
    g.circle(0, -PAN_BRIDLE, 4).fill(STEEL_DARK);
};

/** Rope over both wheels down to the two tie points. */
const drawRope = (g, wheels, ties) => {
    g.clear();
    const [a, b] = wheels;
    const path = () => {
        g.moveTo(ties[0].x, ties[0].y).lineTo(a.x - R, a.y);
        g.arc(a.x, a.y, R, Math.PI, -Math.PI / 2);
        g.lineTo(b.x, b.y - R);
        g.arc(b.x, b.y, R, -Math.PI / 2, 0);
        g.lineTo(ties[1].x, ties[1].y);
    };
    path();
    g.stroke({width: 7, color: ROPE_DARK, cap: 'round', join: 'round'});
    path();
    g.stroke({width: 3, color: ROPE, cap: 'round', join: 'round'});
};

export default {
    type: 'hoist',
    // Only the pans move; the view itself stays where it was placed.
    followBody: false,
    build: (view, params) => {
        const lay = hoistLocal(params);
        view.look.lay = lay;
        view.parts.rope = view.art.addChild(new Graphics());
        view.art.addChild(make(drawBeam, lay.beamY));
        view.parts.wheels = lay.wheels.map(a => {
            const w = view.art.addChild(make(drawWheel));
            w.position.set(a.x, a.y);
            return w;
        });
        const buckets = hoistBuckets(params);
        view.parts.pans = lay.pans.map((p, i) => {
            const pan = view.art.addChild(make(buckets[i] ? drawBucketEnd : drawPan));
            pan.position.set(p.x, p.y);
            return pan;
        });
        drawRope(view.parts.rope, lay.wheels, lay.pans.map(p => ({x: p.x, y: p.y - PAN_BRIDLE})));
    },
    sync: (view, inst) => {
        const {spec, state} = inst;
        const {wheels} = view.look.lay;
        const ties = state.pans.map((body, i) => {
            const pan = view.parts.pans[i];
            // The floor centre sits at a fixed offset from the body's centre of mass.
            const off = {x: state.ties[i].x, y: state.ties[i].y + PAN_BRIDLE};
            const cos = Math.cos(body.angle), sin = Math.sin(body.angle);
            pan.position.set(
                body.position.x - spec.x + off.x * cos - off.y * sin,
                body.position.y - spec.y + off.x * sin + off.y * cos
            );
            pan.rotation = body.angle;
            const t = state.ties[i];
            return {x: body.position.x - spec.x + t.x * cos - t.y * sin, y: body.position.y - spec.y + t.x * sin + t.y * cos};
        });
        drawRope(view.parts.rope, wheels, ties);
        view.parts.wheels.forEach(w => { w.rotation = -state.turn / R; });
    }
};

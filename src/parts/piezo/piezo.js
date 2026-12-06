import {isActiveBody, placeStatic, rect} from "../shared/physics.js";
import {toWorld} from "../shared/fire.js";

/** The electrode post stands at one end of the button (side: 1 right, -1 left); the spark jumps on top of it. */
export const POST_X = 62, POST_W = 18, POST_TOP = -24;
export const SPARK_Y = -36;
export const SPARK_R = 12;
/** Steps one click's spark lasts. */
export const SPARK_STEPS = 36;

/** Where the spark jumps, in the part's own frame. */
export const sparkPoint = params => ({x: params.side * POST_X, y: SPARK_Y});

/**
 * "П'єзокнопка": a button with a piezo crystal inside, like the one in a gas
 * lighter. Every time something presses it, it clicks and a spark jumps between
 * the two electrodes on its post. A spark is fire: it lights a fuse cord, a candle,
 * a rocket. No battery or wires needed.
 */
export default {
    type: 'piezo',
    tags: ['piezo', 'static', 'fire'],
    editor: {options: [{key: 'side', values: [1, -1]}]},
    dynamic: false,
    rotatable: true,
    defaults: {side: 1},
    size: () => ({w: 2 * (POST_X + POST_W / 2), h: 60}),
    /** A fuse cord goes where the spark jumps. */
    firePoints: spec => [toWorld(spec, sparkPoint(spec.params))],
    flames: inst => (inst.state.spark > 0 ? [{...toWorld(inst.spec, sparkPoint(inst.spec.params)), r: SPARK_R}] : []),
    create: spec => {
        const {x, y} = spec, side = spec.params.side;
        const base = rect(x, y + 10, 100, 20, {isStatic: true, chamfer: {radius: 4}});
        const cap = rect(x, y - 6, 70, 12, {isStatic: true});
        const post = rect(x + side * POST_X, y + (POST_TOP + 20) / 2, POST_W, 20 - POST_TOP, {isStatic: true, chamfer: {radius: 3}});
        const sensor = rect(x, y - 16, 80, 26, {isStatic: true, isSensor: true});
        sensor.plugin.role = 'sensor';
        return {body: base, bodies: placeStatic([base, cap, post, sensor], spec), state: {held: 0, spark: 0, clicks: 0}};
    },
    collide: (inst, own, other, pair, sim) => {
        if (own.plugin.role !== 'sensor' || !isActiveBody(other)) return;
        // A new press clicks the crystal: one spark. Something resting on it does not keep sparking.
        if (!inst.state.held) {
            inst.state.clicks++;
            inst.state.spark = SPARK_STEPS;
            sim.emit('spark', {inst});
        }
        inst.state.held = 3;
    },
    after: inst => {
        const s = inst.state;
        if (s.held > 0) s.held--;
        if (s.spark > 0) s.spark--;
    }
};

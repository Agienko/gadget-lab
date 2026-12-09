import {GraphicsContext} from "pixi.js";

/**
 * Pixi leaves bad points in some paths: a point repeated right after itself (an arc or a curve
 * starting where the line before it ended) and a NaN point (an arc with no moveTo after an
 * earlier fill or stroke). Its stroke then makes NaN vertices: desktop GPUs drop them, some
 * Android GPUs draw them as long smears across the screen. Every path is cleaned when it is
 * filled or stroked, before Pixi builds its triangles.
 */
const cleanPoints = (points, closed) => {
    const out = [];
    for (let i = 0; i < points.length; i += 2) {
        const x = points[i], y = points[i + 1];
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        const n = out.length;
        if (n && Math.abs(out[n - 2] - x) < 1e-6 && Math.abs(out[n - 1] - y) < 1e-6) continue;
        out.push(x, y);
    }
    // A closed shape does not repeat its first point at the end either.
    while (closed && out.length > 4 && Math.abs(out[0] - out[out.length - 2]) < 1e-6 && Math.abs(out[1] - out[out.length - 1]) < 1e-6) {
        out.length -= 2;
    }
    return out;
};

const cleanLast = context => {
    const shapes = context.instructions.at(-1)?.data?.path?.shapePath?.shapePrimitives ?? [];
    for (const {shape} of shapes) {
        if (!shape.points) continue;
        const points = cleanPoints(shape.points, shape.closePath);
        if (points.length !== shape.points.length) shape.points = points;
    }
};

for (const name of ['fill', 'stroke']) {
    const original = GraphicsContext.prototype[name];
    GraphicsContext.prototype[name] = function (...args) {
        const count = this.instructions.length;
        const result = original.apply(this, args);
        if (this.instructions.length > count) cleanLast(this);
        return result;
    };
}

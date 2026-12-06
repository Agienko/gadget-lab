import {Graphics} from "pixi.js";

/** Colours and drawing helpers shared by part views. */

export const WOOD = 0xe3a564, WOOD_DARK = 0xb8773a, WOOD_LIGHT = 0xf3c58d;
export const STEEL = 0x64748b, STEEL_DARK = 0x475569, STEEL_LIGHT = 0x94a3b8;

/** A Graphics drawn by draw(g, ...args). */
export const make = (draw, ...args) => {
    const g = new Graphics();
    draw(g, ...args);
    return g;
};

export const starPoints = (r, inner, n = 5) => {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
        const a = -Math.PI / 2 + i * Math.PI / n;
        const rr = i % 2 ? inner : r;
        pts.push(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    return pts;
};

export const drawBall = (g, r, color, dark, mark) => {
    g.circle(0, 0, r).fill(color).stroke({width: 4, color: dark});
    g.circle(0, 0, r * 0.62).stroke({width: 3, color: mark, alpha: 0.55});
    g.circle(r * 0.62, 0, r * 0.14).fill({color: mark, alpha: 0.9});
    g.circle(-r * 0.32, -r * 0.34, r * 0.22).fill({color: 0xffffff, alpha: 0.45});
};

export const drawPlank = (g, len, h, fill = WOOD, dark = WOOD_DARK, light = WOOD_LIGHT) => {
    g.roundRect(-len / 2, -h / 2, len, h, 6).fill(fill).stroke({width: 3, color: dark});
    g.roundRect(-len / 2 + 5, -h / 2 + 3, len - 10, 4, 2).fill({color: light, alpha: 0.9});
    for (let x = -len / 2 + 40; x < len / 2 - 20; x += 70) {
        g.moveTo(x, 1).lineTo(x + 26, 1).stroke({width: 2, color: dark, alpha: 0.35});
    }
    g.circle(-len / 2 + 10, 2, 3).fill(dark);
    g.circle(len / 2 - 10, 2, 3).fill(dark);
};

export const COPPER = 0xf59e0b, COPPER_DARK = 0xb45309;
export const CURRENT = 0xfde047;

/** A copper contact pad: wires snap here. */
export const drawPad = (g, x, y, w = 12, h = 12) => {
    g.roundRect(x - w / 2, y - h / 2, w, h, 3).fill(COPPER).stroke({width: 2, color: COPPER_DARK});
};

/** A small lightning bolt (electric parts), centred at x, y. */
export const drawBolt = (g, x, y, s = 1, color = CURRENT) => {
    g.poly([x + 2 * s, y - 10 * s, x - 6 * s, y + 2 * s, x - 1 * s, y + 2 * s, x - 3 * s, y + 10 * s, x + 6 * s, y - 2 * s, x + 1 * s, y - 2 * s])
        .fill(color).stroke({width: 1.5, color: 0x78350f, join: 'round'});
};

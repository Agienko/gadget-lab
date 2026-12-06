import {COLORS} from "../ui/theme.js";
import {contactMarkers} from "../sim/circuit.js";
import {driveForecast, driveMarkers} from "../sim/drive.js";

/** Build-mode hints drawn over the board: contact dots, turn arrows, button links. Pure drawing, no state. */

/** A straight arrow under a rack: the way it will slide (a red cross: jammed). */
const drawSlideArrow = (g, {x, y, rack: {ux, uy}, omega, jammed}) => {
    if (jammed) {
        g.moveTo(x - 10, y - 10).lineTo(x + 10, y + 10).moveTo(x - 10, y + 10).lineTo(x + 10, y - 10)
            .stroke({width: 5, color: COLORS.red, cap: 'round'});
        return;
    }
    const s = Math.sign(omega), L = 60;
    const tip = {x: x + ux * L * s, y: y + uy * L * s};
    g.moveTo(x - ux * L * s, y - uy * L * s).lineTo(tip.x - ux * 10 * s, tip.y - uy * 10 * s)
        .stroke({width: 5, color: COLORS.orange, alpha: 0.9, cap: 'round'});
    g.poly([tip.x, tip.y, tip.x - ux * 18 * s - uy * 11, tip.y - uy * 18 * s + ux * 11, tip.x - ux * 18 * s + uy * 11, tip.y - uy * 18 * s - ux * 11])
        .fill({color: COLORS.orange, alpha: 0.95});
};

/** A curved arrow around an axle showing which way it will turn (red ring: jammed). */
const drawTurnArrow = (g, f) => {
    const {x, y, r, omega, jammed} = f;
    if (f.rack) return drawSlideArrow(g, f);
    if (jammed) {
        g.moveTo(x + r, y).circle(x, y, r).stroke({width: 5, color: COLORS.red, alpha: 0.8});
        g.moveTo(x - 8, y - r - 8).lineTo(x + 8, y - r + 8).moveTo(x - 8, y - r + 8).lineTo(x + 8, y - r - 8)
            .stroke({width: 5, color: COLORS.red, cap: 'round'});
        return;
    }
    const a0 = -Math.PI * 0.9, a1 = a0 + Math.PI * 1.3;
    g.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r).arc(x, y, r, a0, a1).stroke({width: 5, color: COLORS.orange, alpha: 0.9, cap: 'round'});
    // Arrowhead at the end it turns towards, pointing along the turn.
    const end = omega > 0 ? a1 : a0;
    const s = Math.sign(omega);
    const tip = {x: x + Math.cos(end) * r, y: y + Math.sin(end) * r};
    const t = {x: -Math.sin(end) * s, y: Math.cos(end) * s};
    const n = {x: Math.cos(end), y: Math.sin(end)};
    g.poly([tip.x + t.x * 12, tip.y + t.y * 12, tip.x - n.x * 9, tip.y - n.y * 9, tip.x + n.x * 9, tip.y + n.y * 9])
        .fill({color: COLORS.orange, alpha: 0.95});
};

/** Contact dots (green = touching another contact) and which way every axle will turn once started. */
export const drawContacts = (g, specs) => {
    g.clear();
    for (const m of [...contactMarkers(specs), ...driveMarkers(specs)]) {
        g.circle(m.x, m.y, 9).fill({color: m.connected ? COLORS.green : 0xffffff, alpha: 0.9})
            .stroke({width: 3, color: m.connected ? COLORS.greenDark : COLORS.grey});
    }
    for (const f of driveForecast(specs)) drawTurnArrow(g, f);
};

/** Dashed orange lines from each button to the parts it switches. */
export const drawLinks = (g, specs) => {
    g.clear();
    const byId = new Map(specs.map(s => [s.id, s]));
    for (const s of specs) {
        for (const id of s.params.links ?? []) {
            const t = byId.get(id);
            if (!t) continue;
            const n = Math.floor(Math.hypot(t.x - s.x, t.y - s.y) / 24);
            for (let i = 0; i < n; i += 2) {
                const a = i / n, b = Math.min(1, (i + 1) / n);
                g.moveTo(s.x + (t.x - s.x) * a, s.y + (t.y - s.y) * a)
                    .lineTo(s.x + (t.x - s.x) * b, s.y + (t.y - s.y) * b);
            }
            g.stroke({width: 5, color: COLORS.orange, alpha: 0.75, cap: 'round'});
            g.circle(t.x, t.y, 10).fill({color: COLORS.orange, alpha: 0.8});
        }
    }
};

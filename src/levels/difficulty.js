import {getPart} from "../sim/parts.js";

/**
 * Level difficulty, shown as 1–5 gears on the level card.
 * Built-in levels store it in "difficulty" (worked out by scripts/rate-levels.js,
 * which also plays the solution with every part moved around to see how exact
 * the player has to be). Levels made in the editor get an estimate from their
 * contents only: see gearsOf.
 */

/** What the player has to do in a level. seen: part types met in earlier levels (null: unknown). */
export const levelWork = (level, seen = null) => {
    const solution = level.solution ?? [];
    const inventory = level.inventory ?? [];
    const given = inventory.reduce((sum, item) => sum + (item.count ?? 0), 0);
    const types = [...level.parts ?? [], ...inventory].map(p => p.type);
    return {
        actions: solution.length || given,
        spare: Math.max(0, given - solution.length),
        kinds: new Set(inventory.map(i => i.type)).size,
        // Belts and wires: two taps on the right points, no exact placing.
        belts: solution.filter(s => getPart(s.type)?.link).length,
        fresh: seen ? types.some(t => !seen.has(t)) : false,
    };
};

/** Score thresholds between 1|2, 2|3, 3|4 and 4|5 gears. */
const STEPS = [2.6, 3.8, 5, 6.4];

/**
 * precision: 0 when any placement works, 1 when only the exact one does
 * (1 − the share of nearby placements of the touchiest part that still win).
 */
export const levelDifficulty = (work, precision = 0) => {
    const score = 1 + Math.max(0, work.actions - 1) * 0.8
        + work.spare * 0.5
        + Math.max(0, work.kinds - 1) * 0.7
        + work.belts * 0.5
        + (work.fresh ? 0.8 : 0)
        + precision * 4;
    const gears = 1 + STEPS.filter(s => score >= s).length;
    return {score, gears};
};

/** Gears to show for a level: its stored difficulty, or an estimate. */
export const gearsOf = level => {
    const d = Math.round(level.difficulty);
    if (d >= 1 && d <= 5) return d;
    return levelDifficulty(levelWork(level), 0.5).gears;
};

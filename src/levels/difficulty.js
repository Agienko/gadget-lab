import {PARTS} from "../sim/parts.js";

/**
 * Level difficulty, shown as 1–5 gears on the level card.
 * Built-in levels store it in "difficulty" (worked out by scripts/rate-levels.js,
 * which also plays the solution with every part moved around to see how exact
 * the player has to be). Levels made in the editor get an estimate from their
 * contents only: see gearsOf.
 */

/** Count the parts on the board and in the inventory, and the steps in the solution. */
export const levelWork = level => {
    const solution = level.solution ?? [];
    const inventory = level.inventory ?? [];
    const given = inventory.reduce((sum, item) => sum + (item.count ?? 0), 0);
    // Belts and wires take two steps: one for each end.
    const steps = solution.length
        ? solution.reduce((sum, part) => sum + (PARTS[part.type]?.link ? 2 : 1), 0)
        : inventory.reduce((sum, item) => sum + (item.count ?? 0) * (PARTS[item.type]?.link ? 2 : 1), 0);
    return {
        parts: (level.parts?.length ?? 0) + given,
        steps,
    };
};

/** Score thresholds between 1|2, 2|3, 3|4 and 4|5 gears. */
const THRESHOLDS = [4, 8, 20, 26];

/**
 * precision: 0 when any placement works, 1 when only the exact one does
 * (1 − the share of nearby placements of the touchiest part that still win).
 */
export const levelDifficulty = (work, precision = 0) => {
    const score = work.parts * 0.2 + work.steps * 1.3 + precision * 0.5;
    const gears = 1 + THRESHOLDS.filter(threshold => score >= threshold).length;
    return {score, gears};
};

/** Gears to show for a level: its stored difficulty, or an estimate. */
export const gearsOf = level => {
    const d = Math.round(level.difficulty);
    if (d >= 1 && d <= 5) return d;
    return levelDifficulty(levelWork(level)).gears;
};

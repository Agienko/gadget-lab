import {describe, expect, it} from 'vitest';
import {BUILTIN_LEVELS} from '../src/levels/index.js';
import {validateLevel} from '../src/levels/validate.js';
import {Simulation} from '../src/sim/simulation.js';
import {canPlace} from '../src/sim/placement.js';
import {resolveBelts} from '../src/sim/drive.js';

const sameItem = (item, spec) => item.type === spec.type &&
    JSON.stringify(item.params ?? {}) === JSON.stringify(spec.params ?? {});

describe('built-in levels', () => {
    it('has levels with unique ids', () => {
        expect(BUILTIN_LEVELS.length).toBeGreaterThanOrEqual(10);
        expect(new Set(BUILTIN_LEVELS.map(l => l.id)).size).toBe(BUILTIN_LEVELS.length);
    });

    for (const level of BUILTIN_LEVELS) {
        describe(level.id, () => {
            const solution = (level.solution ?? []).map((s, i) => ({id: `sol${i}`, ...s}));

            it('is valid', () => {
                expect(validateLevel(level)).toEqual([]);
            });

            it('has a difficulty of 1–5 gears (node scripts/rate-levels.js --write)', () => {
                expect([1, 2, 3, 4, 5]).toContain(level.difficulty);
            });

            it('solution uses only inventory parts and fits on the board', () => {
                const left = (level.inventory ?? []).map(i => ({...i}));
                const laid = resolveBelts([...level.parts, ...solution]);
                for (const raw of solution) {
                    const spec = laid.find(s => s.id === raw.id);
                    expect(spec, `${raw.type} ${raw.id} is not laid out`).toBeTruthy();
                    const item = left.find(i => sameItem(i, spec) && i.count > 0);
                    expect(item, `${spec.type} not in inventory`).toBeTruthy();
                    item.count--;
                    expect(canPlace(spec, laid)).toBe(true);
                }
            });

            it('is not solved without the player', () => {
                const sim = new Simulation(level.parts);
                expect(sim.runUntilWin(20)).toBe(false);
            });

            it('is solved by its solution', () => {
                const sim = new Simulation([...level.parts, ...solution]);
                expect(sim.runUntilWin(20)).toBe(true);
            });
        });
    }
});

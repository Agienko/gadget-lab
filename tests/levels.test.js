import {describe, expect, it} from 'vitest';
import {BUILTIN_LEVELS} from '../src/levels/index.js';
import {crowdedPoints, validateLevel} from '../src/levels/validate.js';
import {Simulation} from '../src/sim/simulation.js';
import {canPlace} from '../src/sim/placement.js';
import {linkPoints, resolveLinks} from '../src/sim/links.js';
import {solveCurrents, wiring, CURRENT_ON} from '../src/sim/circuit.js';
import {getPart} from '../src/sim/parts.js';

const sameItem = (item, spec) => item.type === spec.type &&
    JSON.stringify(item.params ?? {}) === JSON.stringify(spec.params ?? {});

/** Every way to put k wires on free contacts of different parts (one wire per contact, within reach). */
const wirings = (specs, k) => {
    const points = linkPoints('wire', specs);
    const max = getPart('wire').defaults.max;
    const pairs = [];
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
        const [a, b] = [points[i], points[j]];
        if (a.id !== b.id && Math.hypot(a.x - b.x, a.y - b.y) <= max) pairs.push([a, b]);
    }
    const out = [];
    const pick = (from, chosen, used) => {
        if (chosen.length === k) return out.push(chosen);
        for (let i = from; i < pairs.length; i++) {
            const [a, b] = pairs[i];
            const keys = [`${a.id}#${a.index}`, `${b.id}#${b.index}`];
            if (keys.some(key => used.has(key))) continue;
            pick(i + 1, [...chosen, {id: `try${chosen.length}`, type: 'wire', from: a.id, fromPole: a.index, to: b.id, toPole: b.index}],
                new Set([...used, ...keys]));
        }
    };
    pick(0, [], new Set());
    return out;
};

/** Ids of loads that would have current with every switch closed and every source working. */
const fedLoads = specs => {
    const electric = specs.filter(s => getPart(s.type).electric);
    const defs = new Map(electric.map(s => [s.id, getPart(s.type)]));
    const currents = solveCurrents(wiring(electric), defs, () => true, () => true);
    return electric.filter(s => defs.get(s.id).electric.load && currents.get(s.id) > CURRENT_ON).map(s => s.id);
};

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
                const laid = resolveLinks([...level.parts, ...solution]);
                for (const raw of solution) {
                    const spec = laid.find(s => s.id === raw.id);
                    expect(spec, `${raw.type} ${raw.id} is not laid out`).toBeTruthy();
                    const item = left.find(i => sameItem(i, spec) && i.count > 0);
                    expect(item, `${spec.type} not in inventory`).toBeTruthy();
                    item.count--;
                    expect(canPlace(spec, laid)).toBe(true);
                }
            });

            it('solution puts one wire per contact', () => {
                expect(crowdedPoints([...level.parts, ...solution])).toEqual([]);
            });

            it('is not solved without the player', () => {
                const sim = new Simulation(level.parts);
                expect(sim.runUntilWin(20)).toBe(false);
            });

            if (level.id === 'bucket-counterweight') {
                for (const id of ['first', 'ball']) {
                    it(`cannot outweigh the counterweight without ${id}`, () => {
                        const sim = new Simulation([...level.parts.filter(s => s.id !== id), ...solution]);
                        expect(sim.runUntilWin(20)).toBe(false);
                    });
                }
            }

            // The source of current the player places (a solar panel...) can not be skipped by wiring the load
            // to contacts that already have current.
            const sources = solution.filter(s => getPart(s.type).electric?.source);
            const wires = solution.filter(s => s.type === 'wire');
            for (const source of sources) {
                it(`can not be solved without its ${source.type}`, () => {
                    const rest = [...level.parts, ...solution.filter(s => s !== source && s.type !== 'wire')];
                    const needed = new Set(fedLoads([...level.parts, ...solution]));
                    for (const tried of wirings(rest, wires.length)) {
                        const specs = [...rest, ...tried];
                        if (!fedLoads(specs).some(id => needed.has(id))) continue;
                        const sim = new Simulation(specs);
                        expect(sim.runUntilWin(20), JSON.stringify(tried.map(w => [w.from, w.fromPole, w.to, w.toPole]))).toBe(false);
                    }
                });
            }

            it('is solved by its solution', () => {
                const sim = new Simulation([...level.parts, ...solution]);
                expect(sim.runUntilWin(20)).toBe(true);
            });
        });
    }
});

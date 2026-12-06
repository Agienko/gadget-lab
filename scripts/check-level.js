// Dev tool: run the checks of tests/levels.test.js on one or more level files.
//   node scripts/check-level.js src/levels/49-magnet-pull.json [...]
// Prints every problem; exit code 1 when a level fails.
import {readFile} from 'node:fs/promises';
import {validateLevel} from '../src/levels/validate.js';
import {Simulation} from '../src/sim/simulation.js';
import {findOverlaps, insideWorld} from '../src/sim/placement.js';
import {resolveLinks} from '../src/sim/links.js';

const sameItem = (item, spec) => item.type === spec.type &&
    JSON.stringify(item.params ?? {}) === JSON.stringify(spec.params ?? {});

const winTime = specs => {
    const sim = new Simulation(specs);
    const won = sim.runUntilWin(20);
    const t = sim.steps / 120;
    sim.destroy();
    return won ? t : null;
};

let failed = false;
for (const file of process.argv.slice(2)) {
    const level = JSON.parse(await readFile(file, 'utf8'));
    const problems = [...validateLevel(level)];
    if (!file.endsWith(`-${level.id}.json`)) problems.push(`file name must end with -${level.id}.json`);
    for (const key of ['goal', 'intro', 'hint']) if (!level[key]) problems.push(`no "${key}" text`);
    const solution = (level.solution ?? []).map((s, i) => ({id: `sol${i}`, ...s}));
    const left = (level.inventory ?? []).map(i => ({...i}));
    const laid = resolveLinks([...level.parts, ...solution]);
    // Fixed parts may touch (a bridge on its ledge), but say so: often it is a mistake.
    const notes = [];
    for (const p of resolveLinks(level.parts)) {
        const hits = findOverlaps(p, resolveLinks(level.parts));
        if (hits.length) notes.push(`note: level part ${p.id} overlaps ${hits.join(', ')}`);
    }
    for (const raw of solution) {
        const spec = laid.find(s => s.id === raw.id);
        if (!spec) { problems.push(`solution ${raw.type} ${raw.id} is not laid out (belt or wire ends missing?)`); continue; }
        const item = left.find(i => sameItem(i, spec) && i.count > 0);
        if (!item) problems.push(`solution ${spec.type} ${JSON.stringify(spec.params ?? {})} is not in the inventory`);
        else item.count--;
        if (!insideWorld(spec)) problems.push(`solution ${spec.type} ${raw.id} is outside the board`);
        const hits = findOverlaps(spec, laid);
        if (hits.length) problems.push(`solution ${spec.type} ${raw.id} at ${spec.x},${spec.y} overlaps ${hits.join(', ')}`);
    }
    const alone = winTime(level.parts);
    if (alone !== null) problems.push(`solved WITHOUT the player at ${alone.toFixed(2)}s`);
    const withSolution = winTime([...level.parts, ...solution]);
    if (withSolution === null) problems.push('NOT solved by its solution within 20 s');
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${file}${withSolution !== null ? ` (win at ${withSolution.toFixed(2)}s)` : ''}`);
    for (const p of [...problems, ...notes]) console.log(`     - ${p}`);
    if (problems.length) failed = true;
}
process.exit(failed ? 1 : 0);

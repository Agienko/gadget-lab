// Dev tool: grid-search placement of one solution part.
//   node scripts/search-solution.js level.json <index> x0:x1:dx y0:y1:dy a0:a1:da
import {readFile} from 'node:fs/promises';
import {Simulation} from '../src/sim/simulation.js';
import {canPlace} from '../src/sim/placement.js';

const [file, idx, xs, ys, as] = process.argv.slice(2);
const level = JSON.parse(await readFile(file, 'utf8'));
const range = s => { const [a, b, d] = s.split(':').map(Number); const r = []; for (let v = a; v <= b; v += d) r.push(v); return r; };
const wins = [];
for (const x of range(xs)) for (const y of range(ys)) for (const angle of range(as)) {
    const solution = level.solution.map((s, i) => ({id: s.id ?? `sol${i}`, ...s, ...(i === +idx ? {x, y, angle} : {})}));
    const all = [...level.parts, ...solution];
    if (!solution.every(s => canPlace(s, all))) continue;
    const sim = new Simulation(all);
    if (sim.runUntilWin(15)) wins.push(`${x},${y},${angle} t=${(sim.steps / 120).toFixed(1)} stars=${sim.stars}`);
    sim.destroy();
}
console.log(wins.length + ' wins');
console.log(wins.join('\n'));

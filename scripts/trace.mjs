// Dev tool: print where one part goes during a run (every 0.1 s) and the events.
//   node scripts/trace.mjs src/levels/16-spring.json ball ['[{"type":"spring","x":640,"y":850}]']
import {readFile} from 'node:fs/promises';
import {Simulation} from '../src/sim/simulation.js';
const [file, id, sol] = process.argv.slice(2);
const level = JSON.parse(await readFile(file, 'utf8'));
const solution = (sol ? JSON.parse(sol) : level.solution).map((s, i) => ({id: `sol${i}`, ...s}));
const sim = new Simulation([...level.parts, ...solution], {onEvent: (n, p) => { if (n !== 'impact') console.log(`${(sim.steps/120).toFixed(2)} ${n} ${p?.inst?.id ?? ''}`); }});
const pts = [];
while (!sim.won && sim.steps < 120 * 15) { sim.step(); if (sim.steps % 12 === 0) { const b = sim.get(id).body.position; pts.push(`${b.x.toFixed(0)},${b.y.toFixed(0)}`); } }
console.log(pts.join(' '));
console.log(sim.won ? 'WIN' : 'no', (sim.steps/120).toFixed(1), 'stars', sim.stars);

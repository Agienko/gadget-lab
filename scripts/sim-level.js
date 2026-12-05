// Dev tool: run a level headless with its solution and print what happens.
//   node scripts/sim-level.js src/levels/01-first-run.json [--no-solution] [--trace]
import {readFile} from 'node:fs/promises';
import {Simulation} from '../src/sim/simulation.js';

const [file, ...flags] = process.argv.slice(2);
const level = JSON.parse(await readFile(file, 'utf8'));
const useSolution = !flags.includes('--no-solution');
const trace = flags.includes('--trace');
const specs = [...level.parts, ...(useSolution ? (level.solution ?? []).map((s, i) => ({id: s.id ?? `sol${i}`, ...s})) : [])];
const events = [];
const sim = new Simulation(specs, {
    onEvent: (name, p) => { if (name !== 'impact') events.push(`${(sim.steps / 120).toFixed(2)}s ${name} ${p?.inst?.id ?? ''}`); }
});
const maxSteps = 120 * 25;
while (!sim.won && sim.steps < maxSteps) {
    sim.step();
    if (trace && sim.steps % 30 === 0) {
        const pos = [...sim.instances.values()].filter(i => i.def.dynamic && !i.removed)
            .map(i => `${i.id}(${i.body.position.x.toFixed(0)},${i.body.position.y.toFixed(0)})`).join(' ');
        console.log(`${(sim.steps / 120).toFixed(2)}s ${pos}`);
    }
}
console.log(events.join('\n'));
console.log(`${level.id}: ${sim.won ? 'WIN' : 'no win'} at ${(sim.steps / 120).toFixed(2)}s, stars ${sim.stars}`);
const goals = sim.goals().map(g => `${g.inst.id}=${g.met}`).join(' ');
console.log('goals', goals);

// Dev tool: look for "cheap" solutions — a level that needs several parts but
// is solved by placing just one inventory part somewhere.
//   node scripts/find-shortcuts.js [src/levels/04-domino.json ...]
// Without arguments checks every level whose solution uses 2+ parts.
import {readdir, readFile} from 'node:fs/promises';
import {Simulation} from '../src/sim/simulation.js';
import {canPlace} from '../src/sim/placement.js';
import {getPart} from '../src/sim/parts.js';
import {WORLD_HEIGHT, WORLD_WIDTH} from '../src/constants/constants.js';

const STEP = 40;
const ANGLES = [-90, -60, -30, 0, 30, 60];
const SECONDS = 8;

const files = process.argv.slice(2).length
    ? process.argv.slice(2)
    : (await readdir('src/levels')).filter(f => f.endsWith('.json')).map(f => `src/levels/${f}`);

let found = 0;
for (const file of files) {
    const level = JSON.parse(await readFile(file, 'utf8'));
    if ((level.solution ?? []).length < 2) continue;
    const wins = [];
    for (const item of level.inventory ?? []) {
        const angles = getPart(item.type).rotatable ? ANGLES : [0];
        for (let x = STEP / 2; x < WORLD_WIDTH; x += STEP) {
            for (let y = STEP / 2; y < WORLD_HEIGHT; y += STEP) {
                for (const angle of angles) {
                    const spec = {id: 'try', type: item.type, x, y, angle, params: item.params};
                    if (!canPlace(spec, level.parts)) continue;
                    const sim = new Simulation([...level.parts, spec]);
                    if (sim.runUntilWin(SECONDS)) wins.push(`${item.type} x=${x} y=${y} angle=${angle}`);
                    sim.destroy();
                }
            }
        }
    }
    found += wins.length;
    console.log(`${level.id}: ${wins.length ? `${wins.length} one-part shortcuts` : 'ok'}`);
    for (const w of wins.slice(0, 10)) console.log(`  ${w}`);
}
process.exit(found ? 1 : 0);

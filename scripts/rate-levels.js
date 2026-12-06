// Dev tool: rates every built-in level's difficulty (1–5 gears on the level card).
//   node scripts/rate-levels.js            print the table
//   node scripts/rate-levels.js --write    also store "difficulty" in each level JSON
//   node scripts/rate-levels.js --keep     with --write: keep difficulty already set by hand
//
// What makes a level hard for a kid (see levelDifficulty in src/levels/difficulty.js):
//   - work: parts to place, belts and wires to put on, spare parts that only confuse,
//     different kinds of parts, a mechanic met for the first time;
//   - precision: each placed part of the solution is moved around (±30 px, ±15°,
//     the steps the board snaps to) and the level is played again. The share of
//     moves that still win is how forgiving the level is. A belt (wire) is tried on
//     every pair of axles (contacts) instead: the share of pairs that win.
import {readdir, readFile, writeFile} from 'node:fs/promises';
import {Simulation} from '../src/sim/simulation.js';
import {canPlace} from '../src/sim/placement.js';
import {isLinked, linkPoints, resolveLinks} from '../src/sim/links.js';
import {getPart} from '../src/sim/parts.js';
import {levelDifficulty, levelWork} from '../src/levels/difficulty.js';

const DIR = new URL('../src/levels/', import.meta.url);
const flags = process.argv.slice(2);
const OFFSETS = [-30, -20, -10, 0, 10, 20, 30];
const TURNS = [-15, 0, 15];

const wins = specs => {
    const sim = new Simulation(specs);
    const won = sim.runUntilWin(20);
    sim.destroy();
    return won;
};

/** Share of tries that still win when one solution part is changed; null when nothing could be tried. */
const tolerance = (level, solution, index) => {
    const part = solution[index];
    const tries = [];
    if (isLinked(part)) {
        const [fromKey, toKey] = getPart(part.type).link.keys;
        const points = linkPoints(part.type, [...level.parts, ...solution]);
        for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
            if (points[i].id === points[j].id) continue;
            tries.push({...part, from: points[i].id, [fromKey]: points[i].index, to: points[j].id, [toKey]: points[j].index});
        }
    } else {
        const turns = getPart(part.type).rotatable ? TURNS : [0];
        for (const dx of OFFSETS) for (const dy of OFFSETS) for (const da of turns) {
            if (!dx && !dy && !da) continue;
            tries.push({...part, x: part.x + dx, y: part.y + dy, angle: (part.angle ?? 0) + da});
        }
    }
    let placed = 0, won = 0;
    for (const t of tries) {
        const specs = resolveLinks([...level.parts, ...solution.map((s, i) => i === index ? t : s)]);
        const spec = specs.find(s => s.id === t.id);
        if (!spec || !canPlace(spec, specs)) continue;
        placed++;
        if (wins(specs)) won++;
    }
    return placed ? won / placed : null;
};

const files = (await readdir(DIR)).filter(f => f.endsWith('.json')).sort();
const levels = await Promise.all(files.map(async f => JSON.parse(await readFile(new URL(f, DIR), 'utf8'))));

const rows = [];
const seen = new Set();
for (const [n, level] of levels.entries()) {
    const solution = (level.solution ?? []).map((s, i) => ({id: s.id ?? `sol${i}`, ...s}));
    const tol = solution.map((_, i) => tolerance(level, solution, i)).filter(t => t !== null);
    const work = levelWork(level, seen);
    for (const p of [...level.parts, ...(level.inventory ?? [])]) seen.add(p.type);
    const precision = tol.length ? 1 - Math.min(...tol) : 0;
    const difficulty = levelDifficulty(work, precision);
    rows.push({file: files[n], level, work, tol, precision, difficulty});
    console.error(`${level.id} done`);
}

const pct = v => `${Math.round(v * 100)}%`.padStart(4);
console.log('рівень          дій зайві типів нове  влучання (мін, по деталях)   бали  ⚙');
for (const {level, work, tol, difficulty} of rows) {
    console.log([
        level.id.padEnd(15),
        String(work.actions).padStart(3),
        String(work.spare).padStart(5),
        String(work.kinds).padStart(5),
        (work.fresh ? 'так' : '').padStart(4),
        `  ${tol.length ? pct(Math.min(...tol)) : '  — '} (${tol.map(pct).join(' ').trim()})`.padEnd(30),
        difficulty.score.toFixed(1).padStart(5),
        '⚙'.repeat(difficulty.gears).padStart(6),
    ].join(' '));
}

if (flags.includes('--write')) {
    for (const {file, level, difficulty} of rows) {
        if (flags.includes('--keep') && level.difficulty) continue;
        const url = new URL(file, DIR);
        const text = await readFile(url, 'utf8');
        const json = JSON.parse(text);
        if (json.difficulty === difficulty.gears) continue;
        // Keep the file's own layout: put the field after "theme" (or "name").
        const anchor = /("theme"|"name")\s*:\s*"[^"]*",?\n?/;
        const next = json.difficulty !== undefined
            ? text.replace(/"difficulty"\s*:\s*\d+/, `"difficulty": ${difficulty.gears}`)
            : text.replace(anchor, m => {
                const indent = text.match(/\n(\s*)"name"/)?.[1] ?? '  ';
                const line = m.endsWith('\n') ? m : `${m}\n`;
                return `${line}${indent}"difficulty": ${difficulty.gears},\n`;
            });
        JSON.parse(next);
        await writeFile(url, next);
    }
    console.log('Записано difficulty у файли рівнів.');
}

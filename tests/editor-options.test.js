import {describe, expect, it} from 'vitest';
import {PARTS} from '../src/sim/parts.js';
import {PART_NAMES, PART_OPTIONS, optionLabel} from '../src/i18n/uk.js';

const ACTIONS = ['link', 'cross'];

describe('part editor options', () => {
    for (const def of Object.values(PARTS)) {
        it(`${def.type} has a name and a label for every option value`, () => {
            expect(PART_NAMES[def.type]).toBeTruthy();
            for (const option of def.editor?.options ?? []) {
                if (option.action) {
                    expect(ACTIONS).toContain(option.action);
                    if (option.action === 'cross') {
                        for (const v of [true, false]) expect(PART_OPTIONS[def.type]?.cross?.[String(v)]).toBeTruthy();
                    }
                    continue;
                }
                expect(option.key in def.defaults, `${option.key} is not a param of ${def.type}`).toBe(true);
                expect(option.values).toContain(def.defaults[option.key]);
                for (const v of option.values) {
                    expect(optionLabel(def.type, option.key, v), `${def.type}.${option.key}=${v}`).not.toBe(String(v));
                }
            }
        });
    }
});

describe('level files', () => {
    it('are numbered as in the game: 01, 02, 03...', async () => {
        const files = Object.keys(import.meta.glob('../src/levels/*.json')).map(f => f.split('/').pop()).sort();
        files.forEach((f, i) => expect(f).toMatch(new RegExp(`^${String(i + 1).padStart(2, '0')}-[a-z0-9-]+\\.json$`)));
    });

    it('have ids without the number, so inserting a level keeps player progress', async () => {
        const modules = import.meta.glob('../src/levels/*.json', {eager: true, import: 'default'});
        for (const [path, level] of Object.entries(modules)) {
            expect(path.endsWith(`-${level.id}.json`), path).toBe(true);
        }
    });
});

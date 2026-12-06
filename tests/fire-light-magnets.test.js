import {describe, expect, it} from 'vitest';
import {Simulation} from '../src/sim/simulation.js';
import {linkFits, linkPoints, resolveLinks} from '../src/sim/links.js';
import {validateLevel} from '../src/levels/validate.js';
import {ropeLine} from '../src/parts/rope/rope.js';

const run = (specs, seconds) => {
    const sim = new Simulation(specs);
    for (let i = 0; i < seconds * 120; i++) sim.step();
    return sim;
};

describe('magnets', () => {
    it('a red face pushes a red ball away and a blue face pulls it', () => {
        const ball = {id: 'b', type: 'magnetBall', x: 800, y: 600, params: {pole: 'N'}};
        const push = run([ball, {id: 'm', type: 'barMagnet', x: 950, y: 600, angle: 90, params: {pole: 'N'}}], 1);
        const pull = run([ball, {id: 'm', type: 'barMagnet', x: 950, y: 600, angle: 90, params: {pole: 'S'}}], 1);
        expect(push.get('b').body.position.x).toBeLessThan(760);
        expect(pull.get('b').body.position.x).toBeGreaterThan(860);
    });

    it('pulls an iron ball with either pole, not a rubber ball', () => {
        const sim = run([
            {id: 'm', type: 'barMagnet', x: 800, y: 300, params: {pole: 'S'}},
            {id: 'hb', type: 'heavyBall', x: 800, y: 420},
            {id: 'mb', type: 'barMagnet', x: 300, y: 300, params: {pole: 'N'}},
            {id: 'b', type: 'ball', x: 300, y: 420}
        ], 1);
        expect(sim.get('hb').body.position.y).toBeLessThan(380);
        expect(sim.get('b').body.position.y).toBeGreaterThan(500);
    });
});

describe('rocket', () => {
    it('waits on its pad until bumped, then flies forward', () => {
        const parts = [{id: 'r', type: 'rocket', x: 300, y: 600, angle: -30}];
        expect(run(parts, 1).get('r').body.position.x).toBeCloseTo(300, 0);
        const sim = run([...parts, {id: 'b', type: 'ball', x: 240, y: 450}], 2);
        expect(sim.get('r').state.frozen).toBe(false);
        expect(sim.get('r').body.position.x).toBeGreaterThan(600);
    });

    it('set to "from fire" ignores a bump but a candle at its tail lights it', () => {
        const rocket = {id: 'r', type: 'rocket', x: 400, y: 500, params: {touch: false}};
        expect(run([rocket, {id: 'b', type: 'ball', x: 400, y: 400}], 1).get('r').state.frozen).toBe(true);
        const sim = run([rocket, {id: 'c', type: 'candle', x: 345, y: 548}], 1);
        expect(sim.get('r').state.frozen).toBe(false);
    });
});

describe('fire', () => {
    it('a candle burns through a rope and the load falls', () => {
        const sim = run([
            {id: 'rope', type: 'rope', x: 800, y: 300, params: {len: 200}},
            {id: 'hb', type: 'heavyBall', x: 800, y: 400},
            {id: 'c', type: 'candle', x: 805, y: 290}
        ], 2);
        expect(sim.get('rope').state.cut).toBeTruthy();
        expect(sim.get('hb').body.position.y).toBeGreaterThan(700);
    });

    it('an unlit candle catches fire from a lit one next to it', () => {
        const sim = run([
            {id: 'a', type: 'candle', x: 700, y: 850},
            {id: 'b', type: 'candle', x: 740, y: 850, params: {lit: false}}
        ], 0.5);
        expect(sim.get('b').state.lit).toBe(true);
    });

    it('fire pops a balloon', () => {
        const sim = run([
            {id: 'c', type: 'candle', x: 800, y: 850},
            {id: 'bl', type: 'balloon', x: 800, y: 900 - 220},
            {id: 'lid', type: 'wall', x: 800, y: 600, params: {w: 200, h: 40}}
        ], 3);
        expect(sim.get('bl').removed).toBe(false);
        const hot = run([
            {id: 'c', type: 'candle', x: 800, y: 850},
            {id: 'bl', type: 'balloon', x: 800, y: 900 - 200},
            {id: 'lid', type: 'wall', x: 800, y: 700, params: {w: 200, h: 40}}
        ], 3);
        expect(hot.get('bl').removed).toBe(true);
    });
});

describe('steam engine and generator', () => {
    const engine = [
        {id: 'e', type: 'steamEngine', x: 400, y: 810},
        {id: 'g', type: 'generator', x: 700, y: 845},
        {id: 'belt', type: 'belt', from: 'e', to: 'g'},
        {id: 'bulb', type: 'bulb', x: 700, y: 870 - 90, params: {goal: true}}
    ];

    it('runs only with a flame under the boiler', () => {
        expect(run(engine, 3).get('e').state.running).toBe(false);
        const sim = run([...engine, {id: 'c', type: 'candle', x: 370, y: 850}], 3);
        expect(sim.get('e').state.running).toBe(true);
        expect(sim.get('g').state.omega).not.toBe(0);
    });

    it('a turning generator lights a bulb on its contacts', () => {
        const parts = [
            {id: 'e', type: 'steamEngine', x: 400, y: 810},
            {id: 'c', type: 'candle', x: 370, y: 850},
            {id: 'g', type: 'generator', x: 700, y: 845},
            {id: 'belt', type: 'belt', from: 'e', to: 'g'},
            {id: 'bulb', type: 'bulb', x: 900, y: 700, params: {goal: true}},
            {id: 'w', type: 'wire', from: 'g', fromPole: 0, to: 'bulb', toPole: 0},
            {id: 'w2', type: 'wire', from: 'bulb', fromPole: 1, to: 'g', toPole: 1}
        ];
        const still = run(parts.filter(p => p.id !== 'c'), 4);
        expect(still.get('g').state.powered).toBe(false);
        const sim = run(parts, 4);
        expect(sim.get('g').state.powered).toBe(true);
    });
});

describe('solar panel', () => {
    // Battery → button-free loop through a bulb; a separate panel loop through a motor.
    const lightLoop = [
        {id: 'bat', type: 'battery', x: 300, y: 600},
        {id: 'bulb', type: 'bulb', x: 300 + 63 + 28, y: 600 - 34},
        {id: 'w1', type: 'wire', from: 'bat', fromPole: 0, to: 'bulb', toPole: 0},
        {id: 'w2', type: 'wire', from: 'bulb', fromPole: 1, to: 'bat', toPole: 1}
    ];
    const panel = {id: 'sp', type: 'solarPanel', x: 420, y: 760, angle: 0};

    it('gives current only while a bulb shines on it', () => {
        const sim = run([...lightLoop, panel], 0.5);
        expect(sim.get('bulb').state.powered).toBe(true);
        expect(sim.get('sp').state.lit).toBe(true);
        const dark = run([...lightLoop.filter(p => p.id !== 'bat'), panel], 0.5);
        expect(dark.get('sp').state.lit).toBe(false);
    });

    it('a crate in between casts a shadow', () => {
        const sim = run([...lightLoop, panel, {id: 'shade', type: 'wall', x: 410, y: 680, params: {w: 200, h: 20}}], 0.5);
        expect(sim.get('sp').state.lit).toBe(false);
    });
});

const cord = (id, from, to, more = {}) => ({id, type: 'fuse', from, to, ...more});

describe('fuse cord', () => {
    it('goes on fire points: candle wick, piezo spark, rocket tail, rope', () => {
        const specs = [
            {id: 'c', type: 'candle', x: 300, y: 600},
            {id: 'p', type: 'piezo', x: 600, y: 600, params: {side: -1}},
            {id: 'r', type: 'rocket', x: 900, y: 400},
            {id: 'rope', type: 'rope', x: 1200, y: 300},
            {id: 'w', type: 'wall', x: 1400, y: 600}
        ];
        expect(linkPoints('fuse', specs).map(p => [p.id, Math.round(p.x), Math.round(p.y)])).toEqual([
            ['c', 300, 574], ['p', 538, 564], ['r', 852, 400], ['rope', 1200, 300]
        ]);
    });

    it('a point holds several cords', () => {
        const specs = [
            {id: 'c', type: 'candle', x: 300, y: 600},
            {id: 'a', type: 'candle', x: 600, y: 600, params: {lit: false}},
            cord('f1', 'c', 'a')
        ];
        expect(linkPoints('fuse', specs)).toHaveLength(2);
    });

    it('reaches only up to max', () => {
        const near = resolveLinks([{id: 'c', type: 'candle', x: 300, y: 600}, {id: 'a', type: 'candle', x: 900, y: 600}, cord('f', 'c', 'a')]);
        expect(linkFits(near.find(s => s.id === 'f'))).toBe(true);
        const far = resolveLinks([{id: 'c', type: 'candle', x: 100, y: 600}, {id: 'a', type: 'candle', x: 900, y: 600}, cord('f', 'c', 'a')]);
        expect(linkFits(far.find(s => s.id === 'f'))).toBe(false);
    });

    it('keeps freely placed fuses from old levels and solutions', () => {
        const source = {id: 'c', type: 'candle', x: 300, y: 600};
        const target = {id: 'r', type: 'rocket', x: 588, y: 574, params: {touch: false}};
        const goal = {id: 'goal', type: 'basket', x: 1200, y: 800};
        const fuse = {id: 'f', type: 'fuse', x: 420, y: 574};
        const level = {id: 'old', name: 'Old', parts: [source, target, goal]};
        expect(validateLevel({...level, parts: [...level.parts, fuse]})).toEqual([]);
        expect(validateLevel({...level, solution: [fuse]})).toEqual([]);
        const sim = run([...level.parts, fuse], 3);
        expect(sim.get('f').state.path.pts[0].x).toBe(300);
        expect(sim.get('r').state.frozen).toBe(false);
    });

    it('rejects invalid endpoints and overlong cords in levels and solutions', () => {
        const parts = [
            {id: 'c', type: 'candle', x: 100, y: 600},
            {id: 'r', type: 'rocket', x: 900, y: 574, params: {touch: false}},
            {id: 'goal', type: 'basket', x: 1200, y: 800}
        ];
        const level = {id: 'cords', name: 'Cords', parts};
        for (const [fuse, error] of [
            [cord('f', 'c', 'r', {toPoint: 1}), 'некоректні точки кріплення'],
            [cord('f', 'c', 'goal'), 'некоректні точки кріплення'],
            [cord('f', 'c', 'r'), 'не дістає до точок кріплення']
        ]) {
            const layout = [...parts, fuse];
            expect(validateLevel({...level, parts: layout})[0]).toContain(error);
            expect(validateLevel({...level, solution: [fuse]})[0]).toContain(error);
            expect(run(layout, 5).get('f')).toBeUndefined();
        }
    });

    it('a candle lights a fuse, the fire runs along it and lights a candle at the far end', () => {
        const parts = [
            {id: 'c1', type: 'candle', x: 300, y: 600},
            {id: 'c2', type: 'candle', x: 650, y: 600, params: {lit: false}},
            cord('f', 'c1', 'c2')
        ];
        const early = run(parts, 1);
        expect(early.get('f').state.burnt).toBeTruthy();
        expect(early.get('c2').state.lit).toBe(false);
        const late = run(parts, 3);
        expect(late.get('f').state.burnt).toEqual({lo: 0, hi: late.get('f').state.path.total});
        expect(late.get('c2').state.lit).toBe(true);
    });

    it('a fuse nobody lights stays whole', () => {
        const sim = run([
            {id: 'a', type: 'candle', x: 300, y: 600, params: {lit: false}},
            {id: 'b', type: 'candle', x: 650, y: 600, params: {lit: false}},
            cord('f', 'a', 'b')
        ], 2);
        expect(sim.get('f').state.burnt).toBe(null);
    });

    it('a flame under the middle of a cord lights it, and the fire runs to both ends', () => {
        const sim = run([
            {id: 'a', type: 'candle', x: 300, y: 600, params: {lit: false}},
            {id: 'b', type: 'candle', x: 900, y: 600, params: {lit: false}},
            // The cord sags 12 + 600 * 0.12 = 84 px: its middle hangs in this flame.
            {id: 'mid', type: 'candle', x: 600, y: 696},
            cord('f', 'a', 'b')
        ], 3);
        expect(sim.get('a').state.lit).toBe(true);
        expect(sim.get('b').state.lit).toBe(true);
    });

    it('a cord on a rope burns it through', () => {
        const sim = run([
            {id: 'c', type: 'candle', x: 300, y: 600},
            {id: 'rope', type: 'rope', x: 700, y: 300, params: {len: 300}},
            {id: 'ball', type: 'ball', x: 700, y: 450},
            cord('f', 'c', 'rope')
        ], 4);
        expect(sim.get('rope').state.cut).toBeTruthy();
        expect(sim.get('ball').body.position.y).toBeGreaterThan(600);
    });

    it('follows a swinging rope until the fire reaches it', () => {
        const sim = run([
            {id: 'c', type: 'candle', x: 200, y: 480},
            {id: 'rope', type: 'rope', x: 750, y: 400, angle: -90, params: {len: 300}},
            {id: 'ball', type: 'ball', x: 900, y: 400},
            cord('f', 'c', 'rope')
        ], 1.5);
        const rope = sim.get('rope'), fuse = sim.get('f');
        const {hook, end} = ropeLine(rope);
        const tip = fuse.state.path.pts.at(-1);
        expect(tip.x).not.toBeCloseTo(750);
        expect(tip.x).toBeCloseTo((hook.x + end.x) / 2);
        expect(tip.y).toBeCloseTo((hook.y + end.y) / 2);
        expect(rope.state.cut).toBeNull();
        sim.runUntilWin(5);
        expect(rope.state.cut).toBeTruthy();
        expect(fuse.state.burnt.hi).toBe(fuse.state.path.total);
    });

    it('a cord lights a rocket at its tail', () => {
        const sim = run([
            {id: 'c', type: 'candle', x: 300, y: 600},
            {id: 'r', type: 'rocket', x: 700, y: 500, params: {touch: false}},
            cord('f', 'c', 'r')
        ], 4);
        expect(sim.get('r').state.frozen).toBe(false);
    });
});

describe('piezo button', () => {
    it('a ball pressing it makes a spark that lights a fuse at its post; resting on it, no more sparks', () => {
        const parts = [
            {id: 'p', type: 'piezo', x: 500, y: 600},
            {id: 'c', type: 'candle', x: 800, y: 600, params: {lit: false}},
            cord('f', 'p', 'c')
        ];
        expect(run(parts, 1).get('f').state.burnt).toBe(null);
        const sim = run([...parts, {id: 'b', type: 'ball', x: 490, y: 450}], 3);
        expect(sim.get('p').state.clicks).toBeGreaterThanOrEqual(1);
        expect(sim.get('p').state.spark).toBe(0);
        expect(sim.get('f').state.burnt).toBeTruthy();
    });

    it('sparks on the left with side -1', () => {
        const sim = run([
            {id: 'p', type: 'piezo', x: 500, y: 600, params: {side: -1}},
            {id: 'c', type: 'candle', x: 200, y: 600, params: {lit: false}},
            cord('f', 'p', 'c'),
            {id: 'b', type: 'ball', x: 510, y: 450}
        ], 2);
        expect(sim.get('f').state.burnt).toBeTruthy();
    });
});

import {describe, expect, it} from 'vitest';
import {Simulation} from '../src/sim/simulation.js';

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
            {id: 'w', type: 'wire', x: 700, y: 890, params: {len: 140}},
            {id: 'bulb', type: 'bulb', x: 700 + 38 + 28, y: 890 - 34 - 70, params: {goal: true}},
            {id: 'w2', type: 'wire', x: 700 + 38 + 28 + 28, y: 873, params: {len: 34}, angle: 90}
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
        {id: 'w', type: 'wire', x: 300, y: 640, params: {len: 260}},
        {id: 'w1', type: 'wire', x: 300 - 63, y: 620, params: {len: 40}, angle: 90},
        {id: 'w2', type: 'wire', x: 300 + 63 + 56, y: 600, params: {len: 80}, angle: 90}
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

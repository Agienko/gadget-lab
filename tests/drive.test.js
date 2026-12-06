import {describe, expect, it} from 'vitest';
import {Simulation} from '../src/sim/simulation.js';
import {beltGeometry, driveForecast, gearing, gearPhases, resolveBelts, TOOTH_PITCH} from '../src/sim/drive.js';

const run = (specs, seconds) => {
    const sim = new Simulation(specs);
    for (let i = 0; i < seconds * 120; i++) sim.step();
    return sim;
};

const hw = (id, x1, x2, y) => ({id, type: 'wire', x: (x1 + x2) / 2, y, params: {len: Math.abs(x2 - x1)}});
const vw = (id, x, y1, y2) => ({id, type: 'wire', x, y: (y1 + y2) / 2, angle: 90, params: {len: Math.abs(y2 - y1)}});

// A motor with current at (500, 780): its pulley turns clockwise at (500, 750).
const poweredMotor = (dir = 1) => [
    {id: 'bat', type: 'battery', x: 300, y: 836},
    {id: 'motor', type: 'motor', x: 500, y: 780, params: {dir}},
    hw('w1', 360, 465, 836),
    vw('w2', 538, 700, 836),
    hw('w3', 237, 538, 700),
    vw('w4', 237, 700, 836)
];
const WHEEL = {x: 500, y: 750};
const belt = (id, from, to, extra = {}) => ({id, type: 'belt', from, to, ...extra});
const gear = (id, x, y, r = 40) => ({id, type: 'gear', x, y, params: {r}});

describe('drive: motor and gears', () => {
    it('a gear touching the motor wheel does not turn: the motor has no teeth', () => {
        const sim = run([...poweredMotor(), gear('g', WHEEL.x, WHEEL.y - 68)], 0.2);
        expect(sim.get('motor').state.omega).toBeGreaterThan(0);
        expect(sim.get('g').state.omega).toBe(0);
    });

    it('a belt from the motor turns a gear the same way, the next gear turns back, slower when bigger', () => {
        const sim = run([...poweredMotor(), gear('a', 800, 600), gear('b', 910, 600, 70), belt('bt', 'motor', 'a')], 0.2);
        const w = sim.get('motor').state.omega;
        expect(sim.get('a').state.omega).toBeCloseTo(w, 6);
        expect(sim.get('b').state.omega).toBeCloseTo(-w * 40 / 70, 6);
    });

    it('a crossed belt turns the other way', () => {
        const sim = run([...poweredMotor(), gear('a', 800, 600), belt('bt', 'motor', 'a', {cross: true})], 0.2);
        expect(sim.get('a').state.omega).toBeCloseTo(-sim.get('motor').state.omega, 6);
    });

    it('a belt longer than it can stretch does nothing', () => {
        const parts = [...poweredMotor(), gear('a', 1300, 300), belt('bt', 'motor', 'a', {params: {max: 500}})];
        expect(run(parts, 0.2).get('a').state.omega).toBe(0);
        const long = parts.map(p => (p.id === 'bt' ? {...p, params: {max: 1000}} : p));
        expect(run(long, 0.2).get('a').state.omega).not.toBe(0);
    });

    it('without current nothing turns', () => {
        const sim = run([...poweredMotor().filter(p => p.id !== 'w3'), gear('a', 800, 600), belt('bt', 'motor', 'a')], 0.2);
        expect(sim.get('a').state.omega).toBe(0);
    });

    it('three gears in a ring jam, and the motor stalls', () => {
        const sim = run([...poweredMotor(), gear('a', 800, 600), gear('b', 880, 600), gear('c', 840, 531), belt('bt', 'motor', 'a')], 0.5);
        expect(sim.get('a').state.jammed).toBe(true);
        expect(sim.get('motor').state.omega).toBe(0);
        expect(Math.abs(sim.get('motor').state.wheel.angularVelocity)).toBeLessThan(0.01);
    });

    it('a gear slides a rack under it, and the rack pushes a ball off its end', () => {
        // Gear r40 over a rack at (900, 620): its axle is at the rack's rim line − 40.
        const parts = [...poweredMotor(), gear('g', 860, 620 - 10 - 40), belt('bt', 'motor', 'g'),
            {id: 'rk', type: 'rack', x: 900, y: 620, params: {len: 300}},
            {id: 'shelf', type: 'wall', x: 900, y: 656, params: {w: 400, h: 40}},
            {id: 'b', type: 'ball', x: 1080, y: 610}];
        const wired = gearing(parts);
        expect(wired.links.find(l => l.b === 'rk')).toMatchObject({a: 'g', k: -40});
        // The motor turns clockwise, so the gear's bottom moves left: the rack moves left.
        const back = run(parts.map(p => p.id === 'b' ? {...p, x: 720} : p), 0.4);
        expect(back.get('rk').state.d).toBeCloseTo(-6 * 0.4 * 60, 0);
        expect(back.get('b').body.position.x).toBeLessThan(640);
        const cross = run([...parts.filter(p => p.id !== 'bt'), {...belt('bt', 'motor', 'g'), cross: true}], 3);
        // Crossed: it moves right until it runs out of teeth under the gear, and the ball falls off.
        expect(cross.get('rk').state.d).toBeCloseTo(-40 + 138, 0);
        expect(cross.get('b').body.position.y).toBeGreaterThan(700);
    });

    it("teeth of meshing gears fall into each other's gaps", () => {
        const wired = gearing([gear('a', 300, 300), gear('b', 388, 366, 70)]);
        const phases = gearPhases(wired);
        const {p, q} = wired.links[0];
        const phi = Math.atan2(q.y - p.y, q.x - p.x);
        const s = TOOTH_PITCH * 2 * Math.PI;
        const mod = v => ((v % s) + s) % s;
        const u1 = mod(p.r * (phases.get('a') - phi));
        const u2 = mod(q.r * (phases.get('b') - phi - Math.PI));
        const off = mod(u1 + u2 - s / 2);
        expect(Math.min(off, s - off)).toBeCloseTo(0, 6);
    });
});

describe('drive: belts', () => {
    // A driven conveyor at (900, 600): its rollers are at x 757 and 1043.
    const conveyor = {id: 'cv', type: 'conveyor', x: 900, y: 600, params: {driven: true}};

    it('a belt lies exactly between the axles it is put on', () => {
        const g = beltGeometry(belt('bt', 'motor', 'cv', {toAxle: 1}), [...poweredMotor(), conveyor]);
        expect(g.x).toBeCloseTo((500 + 1043) / 2);
        expect(g.y).toBeCloseTo((750 + 600) / 2);
        expect(g.len).toBeCloseTo(Math.hypot(543, 150));
        expect(resolveBelts([belt('bt', 'motor', 'gone')])).toEqual([]);
    });

    it('a driven conveyor stands still by itself', () => {
        const sim = run([...poweredMotor(), conveyor, {id: 'c', type: 'crate', x: 900, y: 550}], 1);
        expect(sim.get('cv').state.on).toBe(false);
        expect(Math.abs(sim.get('c').body.position.x - 900)).toBeLessThan(5);
    });

    it('a belt from the motor runs the conveyor the same way, a crossed one the other way', () => {
        const straight = run([...poweredMotor(), conveyor, belt('bt', 'motor', 'cv'), {id: 'c', type: 'crate', x: 900, y: 550}], 1);
        expect(straight.get('cv').state.dir).toBe(1);
        expect(straight.get('c').body.position.x).toBeGreaterThan(960);
        const crossed = run([...poweredMotor(), conveyor, belt('bt', 'motor', 'cv', {cross: true}), {id: 'c', type: 'crate', x: 900, y: 550}], 1);
        expect(crossed.get('cv').state.dir).toBe(-1);
        expect(crossed.get('c').body.position.x).toBeLessThan(840);
    });

    it('a paddle wheel on a belt turns and bats a ball', () => {
        const sim = run([...poweredMotor(), {id: 'pw', type: 'paddleWheel', x: 800, y: 750}, belt('bt', 'motor', 'pw'), {id: 'b', type: 'ball', x: 800, y: 640}], 1.5);
        expect(sim.get('pw').state.omega).toBeGreaterThan(0);
        expect(Math.abs(sim.get('pw').body.angle)).toBeGreaterThan(1);
        expect(Math.hypot(sim.get('b').body.position.x - 800, sim.get('b').body.position.y - 640)).toBeGreaterThan(100);
    });

    it('build mode forecast: arrows show the direction, a ring shows a jam', () => {
        const parts = [...poweredMotor(), gear('a', 800, 600), gear('b', 880, 600), belt('bt', 'motor', 'a')];
        const f = driveForecast(parts);
        expect(f.find(x => x.id === 'a').omega).toBeGreaterThan(0);
        expect(f.find(x => x.id === 'b').omega).toBeLessThan(0);
        const jam = driveForecast([...parts, gear('c', 840, 531)]);
        expect(jam.find(x => x.id === 'a').jammed).toBe(true);
        expect(driveForecast(parts.filter(p => p.id !== 'w3'))).toEqual([]);
    });
});

describe('drive: winch, gate, drawbridge', () => {
    const winch = {id: 'w', type: 'winch', x: 900, y: 500, params: {len: 300}};

    it('a winch turned clockwise lifts its pan with the load', () => {
        const parts = [...poweredMotor(), winch, belt('bt', 'motor', 'w', {params: {max: 700}}), {id: 'b', type: 'ball', x: 900, y: 600}];
        const still = run(parts.filter(p => p.id !== 'bt'), 1);
        const pan0 = still.get('w').state.pan.position.y;
        const sim = run(parts, 2);
        expect(sim.get('w').state.pan.position.y).toBeLessThan(pan0 - 150);
        expect(sim.get('b').body.position.y).toBeLessThan(sim.get('w').state.pan.position.y);
    });

    it('turned the other way it does not go below where it started', () => {
        const parts = [...poweredMotor(), winch, belt('bt', 'motor', 'w', {params: {max: 700}, cross: true})];
        const ref = run([...poweredMotor(), winch], 1).get('w').state.pan.position.y;
        expect(Math.abs(run(parts, 1).get('w').state.pan.position.y - ref)).toBeLessThan(3);
    });

    it('a gate opens while its pulley turns, either way', () => {
        for (const cross of [false, true]) {
            const sim = run([...poweredMotor(), {id: 'g', type: 'gate', x: 900, y: 790, params: {h: 180}}, belt('bt', 'motor', 'g', {cross})], 3);
            expect(sim.get('g').state.open).toBeGreaterThan(150);
            expect(sim.get('g').state.door.position.y).toBeLessThan(640);
        }
        expect(run([...poweredMotor(), {id: 'g', type: 'gate', x: 900, y: 790}], 1).get('g').state.open).toBe(0);
    });

    it('a drawbridge comes down while its pulley turns', () => {
        const bridge = {id: 'd', type: 'drawbridge', x: 900, y: 600};
        const sim = run([...poweredMotor(), bridge, belt('bt', 'motor', 'd')], 3);
        expect(sim.get('d').state.lift).toBe(0);
        expect(Math.abs(sim.get('d').state.plank.angle)).toBeLessThan(0.01);
        expect(sim.get('d').state.plank.position.y).toBeCloseTo(600, 0);
        expect(run([...poweredMotor(), bridge], 1).get('d').state.lift).toBeGreaterThan(1);
    });
});

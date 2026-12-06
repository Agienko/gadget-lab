import {describe, expect, it} from 'vitest';
import {Simulation} from '../src/sim/simulation.js';
import {contactMarkers} from '../src/sim/circuit.js';

const run = (specs, seconds) => {
    const sim = new Simulation(specs);
    for (let i = 0; i < seconds * 120; i++) sim.step();
    return sim;
};

// Horizontal and vertical wires between two coordinates.
const hw = (id, x1, x2, y) => ({id, type: 'wire', x: (x1 + x2) / 2, y, params: {len: Math.abs(x2 - x1)}});
const vw = (id, x, y1, y2) => ({id, type: 'wire', x, y: (y1 + y2) / 2, angle: 90, params: {len: Math.abs(y2 - y1)}});

// Battery at (300, 800): + at x 363, − at x 237.
const battery = {id: 'bat', type: 'battery', x: 300, y: 800};
// Bulb pads stick out at x ± 28, y + 34.
const bulbAt = (x, id = 'bulb') => ({id, type: 'bulb', x, y: 766, params: {goal: true}});

/** + → (wire) → a ... b → down, back along y 880 → up to −. */
const loop = (aX, bX, {skip = []} = {}) => [
    battery,
    hw('wa', 360, aX + 3, 800),
    vw('wb', bX, 800, 880),
    hw('wc', 237, bX, 880),
    vw('wd', 237, 800, 880)
].filter(p => !skip.includes(p.id));

describe('electricity: closed loops', () => {
    it('a closed loop lights the bulb', () => {
        const sim = run([...loop(572, 628), bulbAt(600)], 0.1);
        expect(sim.get('bulb').state.powered).toBe(true);
        for (const id of ['wa', 'wb', 'wc', 'wd', 'bat']) expect(sim.get(id).state.powered, id).toBe(true);
        expect(sim.goalsMet()).toBe(false); // a goal bulb has to shine a moment first
        for (let i = 0; i < 30; i++) sim.step();
        expect(sim.goalsMet()).toBe(true);
    });

    it('an open loop gives no current, even with wires on both pads', () => {
        const sim = run([...loop(572, 628, {skip: ['wc']}), bulbAt(600)], 0.1);
        expect(sim.get('bulb').state.powered).toBe(false);
        expect(sim.get('wa').state.powered).toBe(false);
    });

    it('one wire from the battery is not enough', () => {
        const sim = run([battery, hw('wa', 360, 575, 800), bulbAt(600)], 0.1);
        expect(sim.get('bulb').state.powered).toBe(false);
    });

    it('a short circuit from + to − steals the current', () => {
        const sim = run([...loop(572, 628), bulbAt(600), hw('short', 237, 363, 760)].map(p =>
            p.id === 'short' ? {...p, y: 800} : p), 0.1);
        expect(sim.get('short').state.powered).toBe(true);
        expect(sim.get('bulb').state.powered).toBe(false);
    });

    it('two bulbs in a row both shine', () => {
        const sim = run([...loop(572, 828), bulbAt(600), hw('mid', 625, 775, 800), bulbAt(800, 'bulb2')], 0.1);
        expect(sim.get('bulb').state.powered).toBe(true);
        expect(sim.get('bulb2').state.powered).toBe(true);
    });

    it('crossing wires do not join, touching ends do', () => {
        const parts = [...loop(572, 628, {skip: ['wb', 'wc']}), bulbAt(600), vw('wb', 628, 800, 900)];
        // wc runs across wb's middle: no ends meet, so no join.
        expect(run([...parts, hw('wc', 237, 700, 860)], 0.1).get('bulb').state.powered).toBe(false);
        // wc's end on wb: joined.
        expect(run([...parts, hw('wc', 237, 628, 860)], 0.1).get('bulb').state.powered).toBe(true);
    });

    // Switch contacts: x ± 56 at y + 13. At (470, 787) they are at x 414 and 526, y 800.
    const switchLoop = params => [...loop(572, 628, {skip: ['wa']}), hw('wa1', 360, 417, 800),
        {id: 'sw', type: 'switch', x: 470, y: 787, params}, hw('wa2', 523, 575, 800), bulbAt(600)];

    it('a switch closes the loop only when it is on', () => {
        expect(run(switchLoop({on: false}), 0.1).get('bulb').state.powered).toBe(false);
        expect(run(switchLoop({on: true}), 0.1).get('bulb').state.powered).toBe(true);
    });

    it('a ball hitting the switch turns the bulb on', () => {
        const sim = run([...switchLoop({}), {id: 'b', type: 'ball', x: 470, y: 600}], 1.5);
        expect(sim.get('sw').state.flips).toBeGreaterThan(0);
        expect(sim.get('bulb').state.powered).toBe(sim.get('sw').state.on);
        expect(sim.won).toBe(true);
    });

    it('a linked button flips the switch', () => {
        const sim = run([...switchLoop({}),
            {id: 'btn', type: 'button', x: 1200, y: 875, params: {links: ['sw']}},
            {id: 'c', type: 'crate', x: 1200, y: 700}], 2);
        expect(sim.get('bulb').state.powered).toBe(true);
    });

    it('a push button conducts only while something rests on it', () => {
        // Push button contacts: x ± 56 at y + 10.
        const parts = [...loop(572, 628, {skip: ['wa']}), hw('wa1', 360, 417, 800),
            {id: 'pb', type: 'pushButton', x: 470, y: 790}, hw('wa2', 523, 575, 800), bulbAt(600)];
        expect(run(parts, 1).get('bulb').state.powered).toBe(false);
        expect(run([...parts, {id: 'c', type: 'crate', x: 470, y: 700}], 2).get('bulb').state.powered).toBe(true);
    });

    // Motor pads: x ± 38 at y + 56. At (600, 744) they are at x 562 and 638, y 800.
    const motor = {id: 'm', type: 'motor', x: 600, y: 744};

    it('the motor spins its wheel only in a closed loop', () => {
        const off = run([...loop(562, 638, {skip: ['wc']}), motor], 1);
        expect(Math.abs(off.get('m').state.wheel.angularVelocity)).toBeLessThan(0.01);
        const on = run([...loop(562, 638), motor], 1);
        expect(on.get('m').state.powered).toBe(true);
        expect(on.get('m').state.wheel.angularVelocity).toBeGreaterThan(0.2);
    });

    it('the motor wheel throws a ball dropped on it', () => {
        const sim = run([...loop(562, 638), motor, {id: 'b', type: 'ball', x: 600, y: 560}], 1.5);
        expect(Math.abs(sim.get('b').body.position.x - 600)).toBeGreaterThan(120);
    });

    // Battery at (500, 200): + at 563, − at 437. Magnet at (800, 228): pads at x 760 and 840, y 200.
    const magnetLoop = (extra = []) => [
        {id: 'bat', type: 'battery', x: 500, y: 200},
        hw('wa', 560, 763, 200), vw('wb', 840, 120, 200), hw('wc', 437, 840, 120), vw('wd', 437, 120, 200),
        {id: 'mg', type: 'magnet', x: 800, y: 228}, ...extra
    ];

    it('the magnet holds a heavy ball in a closed loop and drops it in an open one', () => {
        const ball = {id: 'hb', type: 'heavyBall', x: 800, y: 300};
        expect(run(magnetLoop([ball]), 2).get('hb').body.position.y).toBeLessThan(300);
        expect(run(magnetLoop([ball]).filter(p => p.id !== 'wc'), 2).get('hb').body.position.y).toBeGreaterThan(800);
    });

    it('the magnet ignores parts that are not metal', () => {
        const sim = run(magnetLoop([{id: 'b', type: 'ball', x: 800, y: 290}]), 2);
        expect(sim.get('mg').state.powered).toBe(true);
        expect(sim.get('b').body.position.y).toBeGreaterThan(800);
    });

    it('build-mode markers show which contacts touch', () => {
        const markers = contactMarkers([battery, hw('wa', 360, 500, 800), bulbAt(600)]);
        // battery: 2 terminals, wire: 2 ends, bulb: 2 pads; only + and the wire's left end touch.
        expect(markers).toHaveLength(6);
        expect(markers.filter(m => m.connected)).toHaveLength(2);
    });
});

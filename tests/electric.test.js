import {describe, expect, it} from 'vitest';
import {Simulation} from '../src/sim/simulation.js';
import {contactMarkers} from '../src/sim/circuit.js';
import {linkPoints} from '../src/sim/links.js';
import {crowdedPoints} from '../src/levels/validate.js';

const run = (specs, seconds) => {
    const sim = new Simulation(specs);
    for (let i = 0; i < seconds * 120; i++) sim.step();
    return sim;
};

/** A wire put on two contacts: part ids and their poles. */
const wire = (id, from, fromPole, to, toPole) => ({id, type: 'wire', from, fromPole, to, toPole});

// Battery at (300, 800): + (pole 0) at x 363, − (pole 1) at x 237.
const battery = {id: 'bat', type: 'battery', x: 300, y: 800};
// Bulb pads stick out at x ± 28, y + 34.
const bulbAt = (x, id = 'bulb') => ({id, type: 'bulb', x, y: 766, params: {goal: true}});

/** + → wa → part a ... part b → wb → −. */
const loop = (a = 'bulb', b = a, {skip = []} = {}) => [
    battery,
    wire('wa', 'bat', 0, a, 0),
    wire('wb', b, 1, 'bat', 1)
].filter(p => !skip.includes(p.id));

describe('electricity: closed loops', () => {
    it('a closed loop lights the bulb', () => {
        const sim = run([...loop(), bulbAt(600)], 0.1);
        expect(sim.get('bulb').state.powered).toBe(true);
        for (const id of ['wa', 'wb', 'bat']) expect(sim.get(id).state.powered, id).toBe(true);
        expect(sim.goalsMet()).toBe(false); // a goal bulb has to shine a moment first
        for (let i = 0; i < 30; i++) sim.step();
        expect(sim.goalsMet()).toBe(true);
    });

    it('a wire lies between its two contacts', () => {
        const sim = run([...loop(), bulbAt(600)], 0);
        const {x, y, len, angle} = sim.get('wa').spec;
        expect({x, y, len, angle}).toEqual({x: (363 + 572) / 2, y: 800, len: 572 - 363, angle: 0});
    });

    it('an open loop gives no current', () => {
        const sim = run([...loop('bulb', 'bulb', {skip: ['wb']}), bulbAt(600)], 0.1);
        expect(sim.get('bulb').state.powered).toBe(false);
        expect(sim.get('wa').state.powered).toBe(false);
    });

    it('a wire on a part that is not there carries nothing', () => {
        const sim = run([...loop('bulb', 'gone'), bulbAt(600)], 0.1);
        expect(sim.get('bulb').state.powered).toBe(false);
        expect(sim.get('wb')).toBeUndefined();
    });

    it('a short circuit from + to − steals the current', () => {
        const sim = run([...loop(), bulbAt(600), wire('short', 'bat', 0, 'bat', 1)], 0.1);
        expect(sim.get('short').state.powered).toBe(true);
        expect(sim.get('bulb').state.powered).toBe(false);
    });

    it('two bulbs in a row both shine', () => {
        const sim = run([...loop('bulb', 'bulb2'), bulbAt(600), wire('mid', 'bulb', 1, 'bulb2', 0), bulbAt(800, 'bulb2')], 0.1);
        expect(sim.get('bulb').state.powered).toBe(true);
        expect(sim.get('bulb2').state.powered).toBe(true);
    });

    it('a contact holds one wire: a taken contact is not offered again', () => {
        const specs = [...loop(), bulbAt(600), bulbAt(800, 'bulb2')];
        const free = linkPoints('wire', specs).map(p => `${p.id}#${p.index}`);
        expect(free).toEqual(['bulb2#0', 'bulb2#1']);
        expect(linkPoints('wire', specs, {all: true})).toHaveLength(6);
        expect(crowdedPoints(specs)).toEqual([]);
        expect(crowdedPoints([...specs, wire('extra', 'bat', 0, 'bulb2', 0)])).toEqual(['bat#0']);
    });

    it('the circuit itself still joins two wires on one contact (a layout made by hand)', () => {
        const sim = run([...loop(), bulbAt(600), bulbAt(800, 'bulb2'),
            wire('p1', 'bat', 0, 'bulb2', 0), wire('p2', 'bulb2', 1, 'bat', 1)], 0.1);
        expect(sim.get('bulb').state.powered).toBe(true);
        expect(sim.get('bulb2').state.powered).toBe(true);
    });

    it('contacts that touch join without a wire', () => {
        // Bulb pad − (x + 28) right on the battery's + (x 363).
        const sim = run([battery, {...bulbAt(335), y: 766}, wire('wb', 'bulb', 0, 'bat', 1)], 0.1);
        expect(sim.get('bulb').state.powered).toBe(true);
    });

    // Switch at (470, 787), contacts at x 414 and 526.
    const switchLoop = params => [...loop('sw', 'bulb'), {id: 'sw', type: 'switch', x: 470, y: 787, params},
        wire('mid', 'sw', 1, 'bulb', 0), bulbAt(600)];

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
        const parts = [...loop('pb', 'bulb'), {id: 'pb', type: 'pushButton', x: 470, y: 790},
            wire('mid', 'pb', 1, 'bulb', 0), bulbAt(600)];
        expect(run(parts, 1).get('bulb').state.powered).toBe(false);
        expect(run([...parts, {id: 'c', type: 'crate', x: 470, y: 700}], 2).get('bulb').state.powered).toBe(true);
    });

    const motor = {id: 'm', type: 'motor', x: 600, y: 744};

    it('the motor spins its wheel only in a closed loop', () => {
        const off = run([...loop('m', 'm', {skip: ['wb']}), motor], 1);
        expect(Math.abs(off.get('m').state.wheel.angularVelocity)).toBeLessThan(0.01);
        const on = run([...loop('m'), motor], 1);
        expect(on.get('m').state.powered).toBe(true);
        expect(on.get('m').state.wheel.angularVelocity).toBeGreaterThan(0.2);
    });

    it('the motor wheel throws a ball dropped on it', () => {
        const sim = run([...loop('m'), motor, {id: 'b', type: 'ball', x: 600, y: 560}], 1.5);
        expect(Math.abs(sim.get('b').body.position.x - 600)).toBeGreaterThan(120);
    });

    const magnetLoop = (extra = []) => [
        {id: 'bat', type: 'battery', x: 500, y: 200},
        wire('wa', 'bat', 0, 'mg', 0), wire('wb', 'mg', 1, 'bat', 1),
        {id: 'mg', type: 'magnet', x: 800, y: 228}, ...extra
    ];

    it('the magnet holds a heavy ball in a closed loop and drops it in an open one', () => {
        const ball = {id: 'hb', type: 'heavyBall', x: 800, y: 300};
        expect(run(magnetLoop([ball]), 2).get('hb').body.position.y).toBeLessThan(300);
        expect(run(magnetLoop([ball]).filter(p => p.id !== 'wb'), 2).get('hb').body.position.y).toBeGreaterThan(800);
    });

    it('the magnet ignores parts that are not metal', () => {
        const sim = run(magnetLoop([{id: 'b', type: 'ball', x: 800, y: 290}]), 2);
        expect(sim.get('mg').state.powered).toBe(true);
        expect(sim.get('b').body.position.y).toBeGreaterThan(800);
    });

    it('build-mode markers show which contacts have a wire', () => {
        const markers = contactMarkers([battery, wire('wa', 'bat', 0, 'bulb', 1), bulbAt(600)]);
        // battery: 2 terminals, bulb: 2 pads (a wire has no contacts of its own); + and the bulb's right pad are wired.
        expect(markers).toHaveLength(4);
        expect(markers.filter(m => m.connected)).toEqual([{x: 363, y: 800, connected: true}, {x: 628, y: 800, connected: true}]);
    });
});

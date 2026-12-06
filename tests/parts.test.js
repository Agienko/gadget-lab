import {describe, expect, it} from 'vitest';
import {Simulation} from '../src/sim/simulation.js';
import {bucketLoad} from '../src/parts/bucket/bucket.js';
import {Body} from '../src/parts/shared/physics.js';

const run = (specs, seconds) => {
    const sim = new Simulation(specs);
    for (let i = 0; i < seconds * 120; i++) sim.step();
    return sim;
};

describe('new parts', () => {
    it('bucket: holds a ball and a crate and loses their load when they leave', () => {
        const sim = run([
            {id: 'bucket', type: 'bucket', x: 800, y: 845},
            {id: 'ball', type: 'ball', x: 755, y: 745},
            {id: 'crate', type: 'crate', x: 825, y: 690},
            {id: 'outside', type: 'heavyBall', x: 950, y: 745}
        ], 3);
        const bucket = sim.get('bucket').body;
        const ball = sim.get('ball').body;
        const crate = sim.get('crate').body;
        expect(bucketLoad(bucket, sim.dynamicBodies())).toBeCloseTo(ball.mass + crate.mass);

        Body.setPosition(crate, {x: 825, y: 700});
        expect(bucketLoad(bucket, sim.dynamicBodies())).toBeCloseTo(ball.mass);
        sim.removeInstance(sim.get('ball'));
        sim.addPart({id: 'pulley', type: 'pulley', x: 800, y: 845});
        expect(bucketLoad(bucket, sim.dynamicBodies())).toBe(0);
    });

    it('hoist: swapping in an empty bucket does not tip the rope', () => {
        const sim = run([{id: 'h', type: 'hoist', x: 800, y: 500, params: {bucketSide: 'left'}}], 5);
        expect(Math.abs(sim.get('h').state.turn)).toBeLessThan(1);
    });

    it('hoist: the loaded pan goes down and the other one goes up', () => {
        const sim = run([
            {id: 'h', type: 'hoist', x: 800, y: 500, params: {left: 250, right: 250}},
            {id: 'hb', type: 'heavyBall', x: 703, y: 600}
        ], 3);
        const [left, right] = sim.get('h').state.pans;
        expect(left.position.y).toBeGreaterThan(700);
        expect(right.position.y).toBeLessThan(560);
    });

    it('hoist: stays still when nothing is in the pans', () => {
        const sim = run([{id: 'h', type: 'hoist', x: 800, y: 500}], 3);
        const [left, right] = sim.get('h').state.pans;
        expect(Math.abs(left.position.y - right.position.y)).toBeLessThan(2);
    });

    it('spring: kicks what touches it, only once', () => {
        const sim = run([
            {id: 'sp', type: 'spring', x: 400, y: 860},
            {id: 'b', type: 'ball', x: 400, y: 700}
        ], 1);
        expect(sim.get('sp').state.kicks).toBe(1);
        expect(sim.get('b').body.position.y).toBeLessThan(500);
    });

    it('spring: waits for a linked button when set to "from button"', () => {
        const parts = [
            {id: 'sp', type: 'spring', x: 400, y: 860, params: {touch: false}},
            {id: 'b', type: 'ball', x: 400, y: 790}
        ];
        expect(run(parts, 2).get('sp').state.kicks).toBe(0);
        const sim = run([...parts,
            {id: 'btn', type: 'button', x: 1000, y: 875, params: {links: ['sp']}},
            {id: 'c', type: 'crate', x: 1000, y: 700}
        ], 2);
        expect(sim.get('sp').state.kicks).toBe(1);
    });

    it('ramp: a rolling ball flies off the lip', () => {
        const sim = new Simulation([
            {id: 'b', type: 'ball', x: 300, y: 870},
            {id: 'r', type: 'ramp', x: 600, y: 855}
        ]);
        sim.get('b').body.positionPrev.x -= 6; // roll right
        let top = 900;
        for (let i = 0; i < 360; i++) { sim.step(); top = Math.min(top, sim.get('b').body.position.y); }
        expect(sim.get('r').state.boosts).toBeGreaterThan(0);
        expect(top).toBeLessThan(700);
    });

    it('pulley: spins when a ball rolls over it', () => {
        const sim = run([
            {id: 'pl', type: 'plank', x: 300, y: 500, angle: 30, params: {len: 400}},
            {id: 'b', type: 'ball', x: 160, y: 380},
            {id: 'p', type: 'pulley', x: 560, y: 650}
        ], 3);
        const wheel = sim.get('p').body;
        expect(Math.abs(wheel.angle)).toBeGreaterThan(0.2);
        expect(Math.hypot(wheel.position.x - 560, wheel.position.y - 650)).toBeLessThan(3);
    });
});

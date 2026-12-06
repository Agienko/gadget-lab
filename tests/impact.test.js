import {expect, it} from 'vitest';
import {Simulation} from '../src/sim/simulation.js';

it('emits an impact when a ball lands but stays quiet as it rolls down the plank', () => {
    const impacts = [];
    const sim = new Simulation([
        {id: 'ball', type: 'ball', x: 160, y: 180},
        {id: 'plank', type: 'plank', x: 260, y: 280, angle: 22, params: {len: 320}}
    ], {onEvent(name, event) {
        if (name === 'impact') impacts.push(event);
    }});

    for (let i = 0; i < 70; i++) sim.step();
    expect(impacts[0]?.inst).toBe(sim.get('ball'));

    impacts.length = 0;
    for (let i = 0; i < 100; i++) sim.step();
    expect(sim.get('ball').body.position.x).toBeGreaterThan(280);
    expect(impacts).toHaveLength(0);
});

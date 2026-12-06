import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Container, DOMAdapter} from 'pixi.js';
import {Board} from '../src/game/board.js';

vi.mock('../src/audio/audio.js', () => ({audio: {play() {}}}));

describe('board inventory', () => {
    const adapter = DOMAdapter.get();
    let stage, board;

    beforeEach(() => {
        board = null;
        vi.stubGlobal('window', {addEventListener() {}, removeEventListener() {}});
        DOMAdapter.set({
            ...adapter,
            createCanvas(width, height) {
                const gradient = {addColorStop() {}};
                const context = {createLinearGradient: () => gradient, fillRect() {}};
                return {width, height, getContext: () => context};
            }
        });
        stage = new Container();
    });

    afterEach(() => {
        board?.destroy({children: true});
        stage.destroy();
        DOMAdapter.set(adapter);
        vi.unstubAllGlobals();
    });

    it('returns a connected fuse only once when clearing its rocket', () => {
        board = new Board({stage, level: {
            parts: [{id: 'c', type: 'candle', x: 200, y: 480}],
            inventory: [{type: 'rocket', count: 1}, {type: 'fuse', count: 2}]
        }});
        const [rocket, fuse] = board.inventory;
        const rocketPosition = {x: 500, y: 480};
        board.dragNew(rocket.type, rocket.params, rocketPosition, rocket);
        stage.emit('pointerup', {global: rocketPosition});
        board.dragNew(fuse.type, fuse.params, {x: 200, y: 454}, fuse);
        board.linker.tap({x: 200, y: 454});
        board.linker.tap({x: 452, y: 480});
        expect([rocket.count, fuse.count]).toEqual([0, 1]);

        board.clearPlaced();
        expect([rocket.count, fuse.count]).toEqual([1, 2]);
        expect(board.specs.map(spec => spec.id)).toEqual(['c']);
    });

    it('keeps old fuse positions and inventory lengths when playing and saving', () => {
        const part = {id: 'old', type: 'fuse', x: 300, y: 600, angle: -15};
        board = new Board({stage, level: {
            parts: [part],
            inventory: [{type: 'fuse', params: {len: 160}, count: 1}]
        }});
        const [fuse] = board.inventory;
        const position = {x: 500, y: 480};
        board.dragNew(fuse.type, fuse.params, position, fuse);
        stage.emit('pointerup', {global: position});
        board.rotateSelected(15);

        expect(board.partsData()[0]).toEqual(part);
        expect(board.placedData()).toEqual([{id: 'p1', type: 'fuse', ...position, angle: 15, params: {len: 160}}]);
    });
});

import {afterEach, expect, it, vi} from 'vitest';
import {Resizer} from '../src/modules/resizer/resizer.js';

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

it('resizes the mobile game once after the viewport settles', () => {
    vi.useFakeTimers();
    const viewport = Object.assign(new EventTarget(), {
        innerWidth: 800, innerHeight: 450, visualViewport: new EventTarget()
    });
    const orientation = new EventTarget();
    const stage = {scale: {set: vi.fn()}, position: {set: vi.fn()}};
    const app = {stage, renderer: {resize: vi.fn()}, render: vi.fn()};
    vi.stubGlobal('window', viewport);
    vi.stubGlobal('screen', {orientation});
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), {matches: true}));
    vi.stubGlobal('document', {createElement: () => ({classList: {add() {}}, addEventListener() {}}), body: {appendChild() {}}});

    new Resizer(app);
    expect(stage.rotation).toBe(0);

    orientation.dispatchEvent(new Event('change'));
    viewport.innerHeight = 800;
    viewport.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(80);
    viewport.innerWidth = 450;
    viewport.visualViewport.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(80);
    expect(app.renderer.resize).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(80);
    expect(app.renderer.resize.mock.calls).toEqual([[800, 450], [450, 800]]);
    expect(stage.rotation).toBe(Math.PI / 2);
    expect(stage.scale.set).toHaveBeenLastCalledWith(450 / 1080);
});

it('locks landscape after automatic fullscreen opens', async () => {
    let finishFullscreen;
    const root = {requestFullscreen: vi.fn(() => new Promise(resolve => { finishFullscreen = resolve; }))};
    const doc = Object.assign(new EventTarget(), {fullscreenEnabled: true, documentElement: root});
    const lock = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('document', doc);
    vi.stubGlobal('matchMedia', () => ({matches: true}));
    vi.stubGlobal('screen', {orientation: {lock}});

    const {enableAutoFullscreen} = await import('../src/ui/fullscreen/fullscreen.js');
    enableAutoFullscreen(() => true);
    doc.dispatchEvent(new Event('touchend'));
    doc.dispatchEvent(new Event('click'));
    expect(root.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(lock).not.toHaveBeenCalled();

    finishFullscreen();
    await Promise.resolve();
    expect(lock).toHaveBeenCalledWith('landscape');
});

import {sound} from "@pixi/sound";
import {progress} from "../game/progress.js";

/**
 * All sounds are synthesised in code (no audio files yet) and registered in
 * @pixi/sound as WAV buffers, so real recordings can later replace them by
 * alias without touching the game code.
 */

const RATE = 22050;

const toWav = samples => {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const str = (o, s) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    str(8, 'WAVE');
    str(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, RATE, true);
    view.setUint32(28, RATE * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    str(36, 'data');
    view.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) {
        view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 0x7fff, true);
    }
    return buffer;
};

const WAVES = {
    sine: p => Math.sin(2 * Math.PI * p),
    triangle: p => 1 - 4 * Math.abs(Math.round(p - 0.25) - (p - 0.25)),
    square: p => (p % 1 < 0.5 ? 1 : -1) * 0.6,
    noise: () => Math.random() * 2 - 1
};

/** Render a list of notes {t, d, f, f2, wave, vol, attack} into one buffer. */
const render = (notes, length) => {
    const out = new Float32Array(Math.ceil(length * RATE));
    for (const n of notes) {
        const start = Math.floor(n.t * RATE);
        const len = Math.floor(n.d * RATE);
        const wave = WAVES[n.wave ?? 'sine'];
        const attack = (n.attack ?? 0.005) * RATE;
        let phase = 0;
        let lp = 0;
        for (let i = 0; i < len && start + i < out.length; i++) {
            const k = i / len;
            const f = n.f + ((n.f2 ?? n.f) - n.f) * k + (n.vib ? Math.sin(i / RATE * 2 * Math.PI * n.vib) * n.f * 0.08 : 0);
            phase += f / RATE;
            const env = Math.min(1, i / attack) * Math.pow(1 - k, n.decay ?? 2);
            let v = wave(phase) * env * (n.vol ?? 0.5);
            if (n.lowpass) v = lp += (v - lp) * n.lowpass;
            out[start + i] += v;
        }
    }
    return out;
};

const NOTE = name => {
    const map = {C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2};
    const octave = +name.at(-1);
    return 440 * Math.pow(2, (map[name[0]] + (octave - 4) * 12) / 12);
};

const SFX = {
    click: () => render([{t: 0, d: 0.06, f: 900, f2: 650, vol: 0.35}], 0.08),
    pick: () => render([{t: 0, d: 0.09, f: 500, f2: 820, vol: 0.35}], 0.1),
    place: () => render([
        {t: 0, d: 0.1, f: 220, f2: 110, vol: 0.6},
        {t: 0, d: 0.05, f: 0, wave: 'noise', vol: 0.25, lowpass: 0.2}
    ], 0.12),
    error: () => render([
        {t: 0, d: 0.08, f: 200, wave: 'square', vol: 0.25, decay: 0.5},
        {t: 0.11, d: 0.1, f: 170, wave: 'square', vol: 0.25, decay: 0.5}
    ], 0.24),
    rotate: () => render([{t: 0, d: 0.03, f: 1500, vol: 0.25}], 0.04),
    start: () => render(['C5', 'E5', 'G5', 'C6'].map((n, i) => ({t: i * 0.07, d: 0.16, f: NOTE(n), wave: 'triangle', vol: 0.4})), 0.4),
    stop: () => render(['G5', 'E5', 'C5'].map((n, i) => ({t: i * 0.07, d: 0.14, f: NOTE(n), wave: 'triangle', vol: 0.35})), 0.32),
    hit: () => render([
        {t: 0, d: 0.08, f: 0, wave: 'noise', vol: 0.7, lowpass: 0.12, decay: 3},
        {t: 0, d: 0.08, f: 140, f2: 80, vol: 0.5, decay: 3}
    ], 0.1),
    knock: () => render([
        {t: 0, d: 0.05, f: 0, wave: 'noise', vol: 0.5, lowpass: 0.35, decay: 3},
        {t: 0, d: 0.06, f: 520, f2: 380, vol: 0.35, decay: 3}
    ], 0.07),
    bounce: () => render([{t: 0, d: 0.35, f: 180, f2: 520, vol: 0.5, vib: 18, decay: 1.5}], 0.36),
    spring: () => render([
        {t: 0, d: 0.04, f: 0, wave: 'noise', vol: 0.5, lowpass: 0.4, decay: 4},
        {t: 0, d: 0.5, f: 140, f2: 760, wave: 'triangle', vol: 0.45, vib: 26, decay: 1.2}
    ], 0.52),
    switch: () => render([
        {t: 0, d: 0.02, f: 0, wave: 'noise', vol: 0.6, lowpass: 0.6, decay: 4},
        {t: 0, d: 0.04, f: 1800, f2: 1200, wave: 'square', vol: 0.2, decay: 3},
        {t: 0.05, d: 0.02, f: 0, wave: 'noise', vol: 0.4, lowpass: 0.6, decay: 4}
    ], 0.09),
    zap: () => render([
        {t: 0, d: 0.3, f: 110, f2: 130, wave: 'square', vol: 0.18, vib: 50, decay: 1.5},
        {t: 0, d: 0.12, f: 0, wave: 'noise', vol: 0.35, lowpass: 0.5, decay: 3}
    ], 0.32),
    pop: () => render([
        {t: 0, d: 0.06, f: 0, wave: 'noise', vol: 0.9, decay: 4},
        {t: 0, d: 0.04, f: 900, f2: 300, vol: 0.4}
    ], 0.08),
    teleport: () => render([
        {t: 0, d: 0.22, f: 900, f2: 200, wave: 'triangle', vol: 0.3, vib: 30, decay: 1},
        {t: 0.12, d: 0.25, f: 250, f2: 1300, wave: 'triangle', vol: 0.3, vib: 30, decay: 1.2}
    ], 0.4),
    snip: () => render([
        {t: 0, d: 0.035, f: 0, wave: 'noise', vol: 0.6, lowpass: 0.7, decay: 4},
        {t: 0, d: 0.05, f: 2600, f2: 1700, vol: 0.25, decay: 3},
        {t: 0.07, d: 0.03, f: 0, wave: 'noise', vol: 0.4, lowpass: 0.7, decay: 4}
    ], 0.12),
    star: () => render([
        {t: 0, d: 0.2, f: NOTE('E6'), vol: 0.3},
        {t: 0.07, d: 0.25, f: NOTE('B6'), vol: 0.3},
        {t: 0.14, d: 0.3, f: NOTE('E7'), vol: 0.2}
    ], 0.45),
    press: () => render([
        {t: 0, d: 0.03, f: 0, wave: 'noise', vol: 0.4},
        {t: 0.02, d: 0.25, f: NOTE('A5'), vol: 0.35}
    ], 0.3),
    fire: () => render([
        {t: 0, d: 0.5, f: 0, wave: 'noise', vol: 0.45, lowpass: 0.08, decay: 1.2, attack: 0.05},
        {t: 0.05, d: 0.03, f: 0, wave: 'noise', vol: 0.35, lowpass: 0.6, decay: 4},
        {t: 0.21, d: 0.03, f: 0, wave: 'noise', vol: 0.3, lowpass: 0.6, decay: 4}
    ], 0.52),
    whoosh: () => render([
        {t: 0, d: 0.9, f: 0, wave: 'noise', vol: 0.55, lowpass: 0.15, decay: 1, attack: 0.08},
        {t: 0, d: 0.7, f: 90, f2: 260, wave: 'triangle', vol: 0.25, vib: 40, decay: 1}
    ], 0.92),
    steam: () => render([0, 0.22, 0.44].map(t => ({t, d: 0.18, f: 0, wave: 'noise', vol: 0.4, lowpass: 0.3, decay: 1.5, attack: 0.02}))
        .concat([{t: 0.5, d: 0.5, f: NOTE('A5'), f2: NOTE('C6'), wave: 'triangle', vol: 0.2, decay: 1.5}]), 1),
    lamp: () => render([{t: 0, d: 0.4, f: 300, f2: 1100, wave: 'triangle', vol: 0.3, decay: 1}], 0.42),
    goal: () => render([
        {t: 0, d: 0.18, f: NOTE('G5'), wave: 'triangle', vol: 0.35},
        {t: 0.1, d: 0.3, f: NOTE('C6'), wave: 'triangle', vol: 0.35}
    ], 0.42),
    win: () => render([
        ...['C5', 'E5', 'G5'].map((n, i) => ({t: i * 0.12, d: 0.2, f: NOTE(n), wave: 'triangle', vol: 0.4})),
        {t: 0.36, d: 0.7, f: NOTE('C6'), wave: 'triangle', vol: 0.45, decay: 1.2},
        {t: 0.36, d: 0.7, f: NOTE('E6'), wave: 'sine', vol: 0.2, decay: 1.2}
    ], 1.1),
    music: () => {
        const beat = 60 / 96 / 2; // eighth notes at 96 bpm
        const chords = [
            ['C4', 'E4', 'G4', 'C5'], ['A3', 'C4', 'E4', 'A4'],
            ['F3', 'A3', 'C4', 'F4'], ['G3', 'B3', 'D4', 'G4']
        ];
        const melody = ['E5', 'G5', 'C6', 'G5', 'A5', 'E5', 'C5', 'E5', 'F5', 'A5', 'C6', 'A5', 'G5', 'D5', 'B4', 'D5'];
        const notes = [];
        chords.forEach((chord, c) => {
            const bar = c * 8 * beat;
            notes.push({t: bar, d: 8 * beat, f: NOTE(chord[0]) / 2, wave: 'sine', vol: 0.22, attack: 0.02, decay: 0.7});
            for (let i = 0; i < 8; i++) {
                notes.push({t: bar + i * beat, d: beat * 1.6, f: NOTE(chord[[0, 1, 2, 3, 2, 1, 2, 3][i]]), wave: 'triangle', vol: 0.09});
            }
            for (let i = 0; i < 4; i++) {
                notes.push({t: bar + i * 2 * beat, d: beat * 1.8, f: NOTE(melody[c * 4 + i]), wave: 'sine', vol: 0.1, attack: 0.02, decay: 1.4});
            }
        });
        return render(notes, chords.length * 8 * beat);
    }
};

class Audio {
    #lastImpact = 0;
    #musicPlaying = false;

    resume() {
        const context = sound.context.audioContext;
        if (context?.state === 'suspended' || context?.state === 'interrupted') {
            context.resume().catch(error => console.warn('Audio resume failed', error));
        }
    }

    async init() {
        await Promise.all(Object.entries(SFX).map(([name, build]) => new Promise(resolve => {
            setTimeout(resolve, 3000); // never block the game on audio decoding
            try {
                sound.add(name, {source: toWav(build()), preload: true, loaded: () => resolve()});
            } catch (e) {
                console.warn(`Sound ${name} failed`, e);
                resolve();
            }
        })));
    }

    apply() {
        const {sound: on, music} = progress.settings;
        on ? sound.unmuteAll() : sound.muteAll();
        if (on && music) this.startMusic();
        else this.stopMusic();
    }

    play(name, volume = 1) {
        if (!progress.settings.sound || !sound.exists(name)) return;
        sound.play(name, {volume});
    }

    /** Collision sound, rate-limited and scaled by speed. */
    impact(speed, kind = 'hit') {
        const now = performance.now();
        if (now - this.#lastImpact < 50) return;
        this.#lastImpact = now;
        this.play(kind, Math.min(1, speed / 14) * 0.8);
    }

    startMusic() {
        if (this.#musicPlaying || !sound.exists('music')) return;
        this.#musicPlaying = true;
        sound.play('music', {loop: true, volume: 0.35});
    }

    stopMusic() {
        if (!this.#musicPlaying) return;
        this.#musicPlaying = false;
        sound.stop('music');
    }

    toggle(key) {
        progress.setSetting(key, !progress.settings[key]);
        this.apply();
    }
}

export const audio = new Audio();

import {gsap} from "gsap";
import {COLORS} from "../ui/theme.js";
import {burst} from "../ui/widgets.js";
import {audio} from "../audio/audio.js";
import {toWorld} from "../parts/shared/fire.js";
import {sparkPoint} from "../parts/piezo/piezo.js";

/** Sounds named by simulation events that need nothing but the sound. */
const PLAIN_SOUNDS = {spring: 'spring', press: 'press', lamp: 'lamp', switch: 'switch', steam: 'steam'};

/**
 * Sound and effects for one simulation event while the machine runs.
 * A part can pick its own sounds with def.sounds: {impact: 'knock'} (default 'hit'), {power: 'zap'}.
 */
export const playSimEvent = (board, name, p) => {
    const view = p?.inst ? board.views.get(p.inst.id) : null;
    const fx = board.fxLayer;
    if (PLAIN_SOUNDS[name]) return audio.play(PLAIN_SOUNDS[name]);
    switch (name) {
        case 'impact':
            audio.impact(p.speed, p.inst?.def.sounds?.impact ?? 'hit');
            break;
        case 'star':
            audio.play('star');
            burst(fx, view.x, view.y, COLORS.yellow, 14, 80);
            gsap.to(view.scale, {x: 1.8, y: 1.8, duration: 0.3});
            gsap.to(view, {alpha: 0, duration: 0.3});
            break;
        case 'pop':
            audio.play('pop');
            burst(fx, p.inst.body.position.x, p.inst.body.position.y, 0xec4899, 16, 60);
            break;
        case 'teleport': {
            audio.play('teleport');
            const out = board.views.get(p.to.id);
            burst(fx, view.x, view.y, 0x93c5fd, 10, 50);
            burst(fx, out.x, out.y, 0x93c5fd, 12, 70);
            break;
        }
        case 'ignite':
            audio.play('whoosh');
            burst(fx, p.inst.body.position.x, p.inst.body.position.y, 0xf97316, 12, 50);
            break;
        case 'spark': {
            audio.play('zap', 0.8);
            const at = toWorld(p.inst.spec, sparkPoint(p.inst.spec.params));
            burst(fx, at.x, at.y, 0xfde047, 10, 40);
            break;
        }
        case 'light':
            audio.play('fire', 0.7);
            burst(fx, view.x, view.y - 40, 0xfbbf24, 8, 30);
            break;
        case 'burn':
            audio.play('fire');
            burst(fx, p.x, p.y, 0xf97316, 12, 50);
            break;
        case 'snip':
            audio.play('snip');
            burst(fx, p.x, p.y, 0xc08a4a, 10, 50);
            break;
        case 'bounce':
            audio.play('bounce', 0.8);
            view?.bounce();
            break;
        case 'power': {
            const sound = p.inst.def.sounds?.power;
            if (p.on && sound) audio.play(sound);
            break;
        }
        case 'goal':
            audio.play('goal');
            burst(fx, view.x, view.y - 40, COLORS.green, 16, 90);
            break;
        case 'win': {
            const total = board.totalStars();
            const rating = Math.max(1, 3 - (total - p.stars));
            board.events.send('win', {rating, stars: p.stars, total});
            break;
        }
    }
};

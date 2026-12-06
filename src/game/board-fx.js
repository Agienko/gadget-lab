import {Graphics} from "pixi.js";
import {gsap} from "gsap";
import {COLORS} from "../ui/theme.js";
import {burst} from "../ui/widgets.js";
import {audio} from "../audio/audio.js";
import {toWorld} from "../parts/shared/fire.js";
import {sparkPoint} from "../parts/piezo/piezo.js";

/** Sounds named by simulation events that need nothing but the sound. */
const PLAIN_SOUNDS = {spring: 'spring', press: 'press', lamp: 'lamp', switch: 'switch', steam: 'steam'};

const goalSparks = (fx, inst) => {
    const light = inst.def.light?.(inst);
    const {x, y} = light ?? toWorld(inst.spec, {x: 0, y: inst.spec.type === 'basket' ? -32 : -5});
    const ring = fx.addChild(new Graphics().circle(0, 0, 32).stroke({width: 3, color: COLORS.orange}));
    ring.position.set(x, y);
    ring.alpha = 0.8;
    gsap.to(ring.scale, {x: 2.6, y: 2.6, duration: 0.48, ease: 'power2.out'});
    gsap.to(ring, {alpha: 0, duration: 0.48, onComplete: () => ring.destroy()});

    const colors = [COLORS.yellow, 0xfff1c2, COLORS.orange, 0x7dd3fc];
    for (let i = 0; i < 16; i++) {
        const angle = (i / 15 - 0.5) * Math.PI * 1.35 - Math.PI / 2;
        const distance = 55 + Math.random() * 65;
        const spark = fx.addChild(new Graphics().roundRect(-7, -2, 14, 4, 2).fill(colors[i % colors.length]));
        spark.position.set(x, y);
        spark.rotation = angle;
        gsap.to(spark, {
            x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance,
            alpha: 0, duration: 0.4 + Math.random() * 0.22, ease: 'power2.out',
            onComplete: () => spark.destroy()
        });
    }
};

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
            break;
        case 'win': {
            for (const goal of p.goals) goalSparks(fx, goal);
            const total = board.totalStars();
            const rating = Math.max(1, 3 - (total - p.stars));
            board.events.send('win', {rating, stars: p.stars, total});
            break;
        }
    }
};

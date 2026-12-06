import {gsap} from "gsap";
import {make} from "../shared/draw.js";

/** Fill and outline for each pipe colour (the same order as the colour param). */
export const PIPE_LOOKS = [
    {fill: 0x3b82f6, dark: 0x1d4ed8, light: 0x93c5fd},
    {fill: 0x22c55e, dark: 0x15803d, light: 0x86efac},
    {fill: 0xf97316, dark: 0xc2410c, light: 0xfdba74},
    {fill: 0xa855f7, dark: 0x7e22ce, light: 0xd8b4fe}
];

const drawPipe = (g, look) => {
    // Body: a thick U open to the top.
    g.roundRect(-60, -45, 120, 100, 16).fill(look.fill).stroke({width: 4, color: look.dark});
    g.roundRect(-44, -45, 88, 84, 12).fill(0x1e293b);
    g.roundRect(-40, -38, 80, 30, 10).fill({color: look.dark, alpha: 0.6});
    // Swirl inside: where the ball disappears.
    g.arc(0, 8, 18, Math.PI * 0.2, Math.PI * 1.7).stroke({width: 4, color: look.light, alpha: 0.7});
    g.arc(0, 8, 8, Math.PI * 1.2, Math.PI * 2.6).stroke({width: 3, color: look.light, alpha: 0.5});
    // Shine on the side.
    g.roundRect(-55, -30, 6, 70, 3).fill({color: 0xffffff, alpha: 0.35});
};

const drawRim = (g, look) => {
    g.roundRect(-64, -12, 128, 22, 10).fill(look.fill).stroke({width: 4, color: look.dark});
    g.roundRect(-56, -9, 60, 5, 2).fill({color: 0xffffff, alpha: 0.45});
};

export default {
    type: 'pipe',
    /** Editor button colours for an option value (see views.js). */
    optionLook: (key, value) => (key === 'color' ? PIPE_LOOKS[value] : null),
    build: (view, params) => {
        const look = PIPE_LOOKS[params.color % PIPE_LOOKS.length];
        view.art.addChild(make(drawPipe, look));
        view.parts.rim = view.art.addChild(make(drawRim, look));
        view.parts.rim.y = -47;
        view.look.jumps = 0;
    },
    // The rim puffs up whenever a ball goes in or comes out.
    sync: (view, inst) => {
        if (inst.state.jumps === view.look.jumps) return;
        view.look.jumps = inst.state.jumps;
        gsap.fromTo(view.parts.rim.scale, {x: 1.25, y: 1.4}, {x: 1, y: 1, duration: 0.35, ease: 'back.out(3)'});
    }
};

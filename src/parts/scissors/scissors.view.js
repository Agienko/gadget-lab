import {Container} from "pixi.js";
import {gsap} from "gsap";
import {make, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";

const OPEN = 0.32; // half the opening angle of the blades, radians

/** One half: a blade pointing right and a ring handle to the left, around the pivot at 0,0. */
const drawHalf = (g, side) => {
    g.poly([0, -6 * side, 58, -2 * side, 58, 2 * side, 0, 6 * side]).fill(0xe2e8f0).stroke({width: 3, color: STEEL_DARK});
    g.moveTo(4, 0).lineTo(54, 0).stroke({width: 1.5, color: STEEL_LIGHT});
    // The handle sits on the other side of the pivot, so the two halves cross like real scissors.
    g.moveTo(0, 0).lineTo(-18, -6 * side).stroke({width: 8, color: 0xef4444});
    g.circle(-30, -12 * side, 13).stroke({width: 7, color: 0xef4444});
    g.circle(-30, -12 * side, 13).stroke({width: 2, color: 0xb91c1c});
};

export default {
    type: 'scissors',
    build: view => {
        const halves = ['top', 'bottom'].map((name, i) => {
            const c = view.art.addChild(new Container());
            c.addChild(make(drawHalf, i ? 1 : -1));
            c.rotation = i ? OPEN : -OPEN;
            view.parts[name] = c;
            return c;
        });
        view.art.addChild(make(g => g.circle(0, 0, 5).fill(STEEL_DARK).stroke({width: 2, color: 0x1e293b})));
        view.look.halves = halves;
        view.look.snips = 0;
    },
    // Every snip closes the blades and opens them again.
    sync: (view, inst) => {
        if (inst.state.snips === view.look.snips) return;
        view.look.snips = inst.state.snips;
        view.look.halves.forEach((c, i) => {
            gsap.fromTo(c, {rotation: 0}, {rotation: i ? OPEN : -OPEN, duration: 0.35, ease: 'back.out(2)'});
        });
    }
};

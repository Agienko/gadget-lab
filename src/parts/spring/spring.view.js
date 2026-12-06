import {Graphics} from "pixi.js";
import {make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {plateY, SPRING_BASE_H, SPRING_BASE_Y, SPRING_PLATE_H, SPRING_SQUEEZED, SPRING_W} from "./spring.js";

const drawBase = g => {
    g.roundRect(-(SPRING_W + 10) / 2, SPRING_BASE_Y - SPRING_BASE_H / 2, SPRING_W + 10, SPRING_BASE_H, 4)
        .fill(STEEL).stroke({width: 3, color: STEEL_DARK});
    g.roundRect(-(SPRING_W + 10) / 2 + 4, SPRING_BASE_Y - SPRING_BASE_H / 2 + 3, SPRING_W + 2, 3, 2).fill({color: STEEL_LIGHT, alpha: 0.8});
};

/** Zig-zag coils between the base and the plate. */
const drawCoils = (g, stretch) => {
    g.clear();
    const bottom = SPRING_BASE_Y - SPRING_BASE_H / 2;
    const top = bottom - stretch;
    const turns = 5;
    for (const x0 of [-26, 26]) {
        g.moveTo(x0, bottom);
        for (let i = 1; i <= turns * 2; i++) {
            const y = bottom - (stretch * i) / (turns * 2);
            g.lineTo(x0 + (i % 2 ? 12 : -12), i === turns * 2 ? top : y);
        }
        g.stroke({width: 4, color: 0x0f766e, cap: 'round', join: 'round'});
    }
};

const drawPlate = (g, touch) => {
    g.roundRect(-SPRING_W / 2, -SPRING_PLATE_H / 2, SPRING_W, SPRING_PLATE_H, 6)
        .fill(touch ? 0x14b8a6 : 0xf97316).stroke({width: 3, color: touch ? 0x0f766e : 0xc2410c});
    g.roundRect(-SPRING_W / 2 + 6, -SPRING_PLATE_H / 2 + 3, SPRING_W - 12, 3, 2).fill({color: 0xffffff, alpha: 0.5});
};

const setStretch = (view, stretch) => {
    view.look.stretch = stretch;
    drawCoils(view.parts.coils, stretch);
    view.parts.plate.y = plateY(stretch);
};

export default {
    type: 'spring',
    build: (view, params) => {
        view.parts.coils = view.art.addChild(new Graphics());
        view.art.addChild(make(drawBase));
        // Teal plate: fires on touch; orange plate: waits for a button.
        view.parts.plate = view.art.addChild(make(drawPlate, params.touch));
        setStretch(view, SPRING_SQUEEZED);
    },
    sync: (view, inst) => {
        if (inst.state.stretch !== view.look.stretch) setStretch(view, inst.state.stretch);
    }
};

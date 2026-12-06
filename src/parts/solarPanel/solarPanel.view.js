import {Graphics} from "pixi.js";
import {CURRENT, drawBolt, drawPad, make, STEEL, STEEL_DARK} from "../shared/draw.js";
import {PANEL_H, PANEL_W, SOLAR_PAD_X, SOLAR_PAD_Y} from "./solarPanel.js";

const drawPanel = g => {
    // Stand with the two contacts at its feet.
    g.roundRect(-30, 6, 60, 20, 4).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
    g.rect(-SOLAR_PAD_X, SOLAR_PAD_Y - 2, SOLAR_PAD_X * 2, 4).fill(0x475569);
    g.rect(SOLAR_PAD_X - 22, SOLAR_PAD_Y - 12, 9, 3).fill(0xffffff);
    g.rect(SOLAR_PAD_X - 19, SOLAR_PAD_Y - 15, 3, 9).fill(0xffffff);
    g.rect(-SOLAR_PAD_X + 13, SOLAR_PAD_Y - 12, 9, 3).fill(0xffffff);
    drawPad(g, -SOLAR_PAD_X, SOLAR_PAD_Y);
    drawPad(g, SOLAR_PAD_X, SOLAR_PAD_Y);
    // Blue cells in a silver frame.
    const top = -8 - PANEL_H / 2;
    g.roundRect(-PANEL_W / 2, top, PANEL_W, PANEL_H, 4).fill(0x1e3a8a).stroke({width: 3, color: 0x94a3b8});
    for (let x = -PANEL_W / 2 + 20; x < PANEL_W / 2; x += 20) g.moveTo(x, top + 2).lineTo(x, top + PANEL_H - 2).stroke({width: 1.5, color: 0x93c5fd});
    g.moveTo(-PANEL_W / 2 + 3, top + PANEL_H / 2).lineTo(PANEL_W / 2 - 3, top + PANEL_H / 2).stroke({width: 1.5, color: 0x93c5fd});
};

export default {
    type: 'solarPanel',
    build: view => {
        view.parts.glow = view.art.addChild(new Graphics()
            .roundRect(-PANEL_W / 2 - 12, -8 - PANEL_H / 2 - 12, PANEL_W + 24, PANEL_H + 24, 14).fill({color: CURRENT, alpha: 0.6}));
        view.parts.glow.visible = false;
        view.art.addChild(make(drawPanel));
        // Bright cells and a small bolt while it makes current.
        view.parts.shine = view.art.addChild(new Graphics()
            .roundRect(-PANEL_W / 2 + 3, -8 - PANEL_H / 2 + 2, PANEL_W - 6, PANEL_H - 4, 3).fill({color: 0x7dd3fc, alpha: 0.7}));
        drawBolt(view.parts.shine, 0, -8, 0.9);
        view.parts.shine.visible = false;
    },
    sync: (view, inst) => {
        const glow = view.parts.glow;
        glow.visible = inst.state.lit;
        view.parts.shine.visible = inst.state.lit;
        if (glow.visible) glow.alpha = 0.6 + 0.4 * Math.sin(performance.now() / 160);
    }
};

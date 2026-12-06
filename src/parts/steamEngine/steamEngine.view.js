import {Container, Graphics} from "pixi.js";
import {make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {drawPulley} from "../gear/gear.view.js";
import {BOIL, BOILER, FIREBOX, HEAT_MAX, LEG_W, LEGS, WHEEL} from "./steamEngine.js";

const COPPER = 0xc2410c, COPPER_LIGHT = 0xfb923c, COPPER_DARK = 0x7c2d12;
const GAUGE = {x: -70, y: -50};
const CYL = {x: 22, y: -50};

const drawFrame = g => {
    for (const x of LEGS) g.roundRect(x - LEG_W / 2, -18, LEG_W, 108, 4).fill(STEEL_DARK).stroke({width: 2, color: 0x1e293b});
    g.roundRect(LEGS[0] - 4, 82, LEGS[1] - LEGS[0] + 8, 8, 3).fill({color: 0x1e293b, alpha: 0.25});
    // Chimney.
    g.roundRect(BOILER.x - 60, -90, 20, 24, 3).fill(0x334155).stroke({width: 2, color: 0x0f172a});
    // Copper boiler with rivet bands.
    const {x, y, w, h} = BOILER;
    g.roundRect(x - w / 2, y - h / 2, w, h, 28).fill(COPPER).stroke({width: 3, color: COPPER_DARK});
    g.roundRect(x - w / 2 + 14, y - h / 2 + 7, w - 28, 8, 4).fill({color: COPPER_LIGHT, alpha: 0.8});
    for (const bx of [x - 30, x + 30]) {
        g.rect(bx - 3, y - h / 2 + 2, 6, h - 4).fill(COPPER_DARK);
        for (let ry = y - h / 2 + 10; ry < y + h / 2 - 6; ry += 12) g.circle(bx, ry, 2).fill(COPPER_LIGHT);
    }
    // Firebox opening under the boiler.
    g.roundRect(FIREBOX.x - 34, -20, 68, 8, 3).fill(0x1e293b);
    // Pressure gauge.
    g.circle(GAUGE.x, GAUGE.y, 15).fill(0xf8fafc).stroke({width: 3, color: STEEL_DARK});
    // Red "hot" zone: start a fresh path at the arc's first point, or Pixi joins it to the last one with a stray line.
    const hot = Math.PI * 0.75 + Math.PI * 1.5 * BOIL / HEAT_MAX;
    g.moveTo(GAUGE.x + Math.cos(hot) * 11, GAUGE.y + Math.sin(hot) * 11)
        .arc(GAUGE.x, GAUGE.y, 11, hot, Math.PI * 2.25).stroke({width: 3, color: 0xef4444});
    // Steam cylinder joining the boiler to the wheel.
    g.roundRect(CYL.x - 14, CYL.y - 14, 32, 28, 6).fill(STEEL).stroke({width: 3, color: STEEL_DARK});
    g.roundRect(CYL.x - 10, CYL.y - 10, 24, 5, 2).fill(STEEL_LIGHT);
};

const drawWheel = g => {
    g.circle(0, 0, WHEEL.r).fill(0x334155).stroke({width: 3, color: 0x0f172a});
    g.circle(0, 0, WHEEL.r - 8).fill(0x64748b);
    for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        g.moveTo(0, 0).lineTo(Math.cos(a) * (WHEEL.r - 8), Math.sin(a) * (WHEEL.r - 8)).stroke({width: 4, color: 0x334155});
    }
    drawPulley(g);
};

export default {
    type: 'steamEngine',
    build: view => {
        view.parts.steam = view.art.addChild(new Container());
        view.art.addChild(make(drawFrame));
        view.parts.wheel = view.art.addChild(make(drawWheel));
        view.parts.wheel.position.set(WHEEL.x, WHEEL.y);
        view.parts.rod = view.art.addChild(new Graphics());
        view.parts.needle = view.art.addChild(new Graphics().moveTo(0, 0).lineTo(10, 0).stroke({width: 3, color: 0x0f172a, cap: 'round'}));
        view.parts.needle.position.set(GAUGE.x, GAUGE.y);
        view.parts.needle.rotation = Math.PI * 0.75;
        view.parts.glow = view.art.addChild(new Graphics().roundRect(FIREBOX.x - 34, -20, 68, 8, 3).fill(0xf97316));
        view.parts.glow.alpha = 0;
        view.look.turn = 0;
        view.look.puff = 0;
        drawRod(view, 0);
    },
    sync: (view, inst, dt) => {
        const {heat, running, turn} = inst.state;
        view.parts.wheel.rotation = turn;
        view.parts.needle.rotation = Math.PI * 0.75 + Math.PI * 1.5 * heat / HEAT_MAX;
        view.parts.glow.alpha = Math.min(1, heat / BOIL) * 0.9;
        drawRod(view, turn);
        // Steam puffs out of the chimney while it runs.
        const steam = view.parts.steam;
        view.look.puff -= (dt ?? 16) / 1000;
        if (running && view.look.puff <= 0) {
            view.look.puff = 0.35;
            const p = steam.addChild(new Graphics().circle(0, 0, 10).fill({color: 0xffffff, alpha: 0.9}));
            p.position.set(BOILER.x - 50, -92);
        }
        for (const p of [...steam.children]) {
            p.y -= 1.2;
            p.x += 0.4;
            p.scale.set(p.scale.x + 0.03);
            p.alpha -= 0.012;
            if (p.alpha <= 0) p.destroy();
        }
    }
};

/** Piston rod from the cylinder to a crank pin on the wheel. */
const drawRod = (view, turn) => {
    const pin = {x: WHEEL.x + Math.cos(turn) * 20, y: WHEEL.y + Math.sin(turn) * 20};
    view.parts.rod.clear()
        .moveTo(CYL.x + 16, CYL.y).lineTo(pin.x, pin.y).stroke({width: 6, color: STEEL_LIGHT, cap: 'round'})
        .circle(pin.x, pin.y, 4).fill(0x0f172a);
};

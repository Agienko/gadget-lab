import {COLORS} from "../../ui/theme.js";
import {drawPad, make, STEEL, STEEL_DARK, STEEL_LIGHT} from "../shared/draw.js";
import {SWITCH_W} from "./switch.js";

const LEVER_ANGLE = 0.6;

const drawBase = g => {
    drawPad(g, -SWITCH_W / 2 - 3, 13, 12, 14);
    drawPad(g, SWITCH_W / 2 + 3, 13, 12, 14);
    g.roundRect(-SWITCH_W / 2, 1, SWITCH_W, 24, 6).fill(0x334155).stroke({width: 3, color: 0x0f172a});
    g.roundRect(-SWITCH_W / 2 + 6, 4, SWITCH_W - 12, 4, 2).fill({color: 0xffffff, alpha: 0.2});
    g.roundRect(-14, -6, 28, 10, 4).fill(STEEL_DARK);
};

const drawLever = g => {
    g.roundRect(-4, -34, 8, 34, 4).fill(STEEL_LIGHT).stroke({width: 2, color: STEEL});
    g.circle(0, -36, 9).fill(0xef4444).stroke({width: 3, color: 0x991b1b});
    g.circle(-3, -39, 3).fill({color: 0xffffff, alpha: 0.6});
};

const drawLight = (g, on) => {
    g.circle(0, 0, 6).fill(on ? COLORS.green : 0x991b1b).stroke({width: 2, color: 0x0f172a});
};

const setLight = (view, on) => {
    view.look.on = on;
    view.parts.light?.destroy();
    view.parts.light = view.art.addChild(make(drawLight, on));
    view.parts.light.position.set(SWITCH_W / 2 - 16, 13);
};

export default {
    type: 'switch',
    build: (view, params) => {
        view.art.addChild(make(drawBase));
        view.parts.lever = view.art.addChild(make(drawLever));
        view.parts.lever.y = -1;
        view.parts.lever.rotation = params.on ? LEVER_ANGLE : -LEVER_ANGLE;
        setLight(view, params.on);
    },
    sync: (view, inst) => {
        const lever = view.parts.lever;
        const target = inst.state.on ? LEVER_ANGLE : -LEVER_ANGLE;
        lever.rotation += (target - lever.rotation) * 0.35;
        if (inst.state.on !== view.look.on) setLight(view, inst.state.on);
    }
};

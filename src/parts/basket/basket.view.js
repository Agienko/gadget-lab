import {Graphics} from "pixi.js";
import {COLORS} from "../../ui/theme.js";
import {make} from "../shared/draw.js";

const drawBasket = g => {
    for (let x = -60; x <= 60; x += 20) g.moveTo(x, -50).lineTo(x + 8, 44).stroke({width: 2, color: 0xa78bfa, alpha: 0.55});
    for (let y = -30; y <= 30; y += 20) g.moveTo(-64, y).lineTo(64, y + 4).stroke({width: 2, color: 0xa78bfa, alpha: 0.55});
    g.roundRect(-80, 44, 160, 16, 6).fill(0x8b5cf6).stroke({width: 3, color: 0x6d28d9});
    g.roundRect(-80, -60, 16, 120, 6).fill(0x8b5cf6).stroke({width: 3, color: 0x6d28d9});
    g.roundRect(64, -60, 16, 120, 6).fill(0x8b5cf6).stroke({width: 3, color: 0x6d28d9});
};

export default {
    type: 'basket',
    build: view => {
        // Green glow behind the basket while the goal is being met.
        view.parts.glow = view.art.addChild(new Graphics().roundRect(-76, -56, 152, 112, 16).fill({color: COLORS.green, alpha: 0.35}));
        view.parts.glow.visible = false;
        view.art.addChild(make(drawBasket));
    },
    sync: (view, inst) => {
        view.parts.glow.visible = inst.state.met || inst.state.hold > 0;
    }
};

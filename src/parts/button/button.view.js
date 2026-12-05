import {COLORS} from "../../ui/theme.js";
import {make, STEEL_DARK} from "../shared/draw.js";

const drawBase = g => {
    g.roundRect(-50, 0, 100, 20, 5).fill(STEEL_DARK).stroke({width: 2, color: 0x1e293b});
};

const drawCap = (g, color = 0xef4444, dark = 0xb91c1c) => {
    g.roundRect(-35, -12, 70, 14, 7).fill(color).stroke({width: 3, color: dark});
    g.roundRect(-28, -10, 30, 4, 2).fill({color: 0xffffff, alpha: 0.5});
};

export default {
    type: 'button',
    build: view => {
        view.parts.cap = view.art.addChild(make(drawCap));
        view.art.addChild(make(drawBase));
    },
    // Once pressed, the cap sinks and turns green.
    sync: (view, inst) => {
        if (!inst.state.pressed || view.look.pressed) return;
        view.look.pressed = true;
        view.parts.cap.destroy();
        view.parts.cap = view.art.addChildAt(make(drawCap, COLORS.green, COLORS.greenDark), 0);
        view.parts.cap.y = 7;
    }
};

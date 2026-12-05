import {Container, Graphics} from "pixi.js";
import {make} from "../shared/draw.js";

const drawBody = g => {
    g.roundRect(-35, -50, 70, 100, 14).fill(0x0ea5e9).stroke({width: 4, color: 0x0369a1});
    g.roundRect(-28, -42, 14, 84, 6).fill({color: 0xffffff, alpha: 0.25});
    g.rect(22, -44, 8, 88).fill(0x0369a1);
    for (let y = -36; y <= 36; y += 12) g.moveTo(24, y).lineTo(36, y).stroke({width: 3, color: 0xe0f2fe});
    g.circle(0, 0, 10).fill(0x0369a1);
};

const drawBlades = g => {
    g.ellipse(0, -22, 7, 20).fill(0xe0f2fe);
    g.ellipse(0, 22, 7, 20).fill(0xe0f2fe);
    g.circle(0, 0, 6).fill(0x0c4a6e);
};

const setOn = (view, on) => {
    view.look.on = on;
    view.parts.blades.alpha = on ? 1 : 0.6;
};

/** White streaks flying away from the fan along its blow length. */
const updateWind = (view, dt) => {
    const wind = view.parts.wind;
    const len = view.spec.params.length;
    if (wind.children.length < 10 && Math.random() < 0.3) {
        const line = new Graphics().roundRect(0, -2, 34, 4, 2).fill({color: 0xffffff, alpha: 0.9});
        line.x = 40;
        line.y = (Math.random() - 0.5) * 110;
        wind.addChild(line);
    }
    for (const line of [...wind.children]) {
        line.x += dt * 0.9;
        line.alpha = 0.7 * (1 - line.x / len);
        if (line.x > len) line.destroy();
    }
};

export default {
    type: 'fan',
    // The blades stick out to the right, so icons leave room for them.
    iconExtraWidth: 1.2,
    build: (view, params) => {
        view.parts.wind = view.art.addChild(new Container());
        view.art.addChild(make(drawBody));
        view.parts.blades = view.art.addChild(make(drawBlades));
        view.parts.blades.x = 40;
        view.parts.blades.scale.x = 0.5;
        setOn(view, params.on);
    },
    sync: (view, inst, dt) => {
        if (inst.state.on !== view.look.on) setOn(view, inst.state.on);
        if (view.look.on) {
            view.parts.blades.scale.y = Math.cos(performance.now() / 40);
            updateWind(view, dt);
        }
    }
};

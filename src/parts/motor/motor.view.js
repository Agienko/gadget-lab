import {Graphics} from "pixi.js";
import {CURRENT, drawBolt, drawPad, make} from "../shared/draw.js";
import {drawPulley} from "../gear/gear.view.js";
import {HOUSING_H, HOUSING_Y, MOTOR_PAD_X, MOTOR_PAD_Y, MOTOR_W, WHEEL_R, WHEEL_Y} from "./motor.js";

const drawHousing = g => {
    const top = HOUSING_Y - HOUSING_H / 2;
    g.rect(-6, WHEEL_Y, 12, top - WHEEL_Y + 4).fill(0x475569);
    g.roundRect(-MOTOR_W / 2, top, MOTOR_W, HOUSING_H, 8).fill(0x2563eb).stroke({width: 3, color: 0x1e3a8a});
    g.roundRect(-MOTOR_W / 2 + 6, top + 4, MOTOR_W - 12, 5, 2).fill({color: 0xffffff, alpha: 0.3});
    for (let x = -MOTOR_W / 2 + 12; x < -6; x += 9) g.roundRect(x, top + 16, 4, 26, 2).fill(0x1e3a8a);
    drawBolt(g, 22, HOUSING_Y + 2, 1.1);
    drawPad(g, -MOTOR_PAD_X, MOTOR_PAD_Y);
    drawPad(g, MOTOR_PAD_X, MOTOR_PAD_Y);
};

const drawWheel = g => {
    g.circle(0, 0, WHEEL_R).fill(0x1f2937).stroke({width: 3, color: 0x0f172a});
    g.circle(0, 0, WHEEL_R - 8).fill(0x94a3b8);
    for (let i = 0; i < 3; i++) {
        const a = i * Math.PI * 2 / 3;
        g.moveTo(0, 0).lineTo(Math.cos(a) * (WHEEL_R - 9), Math.sin(a) * (WHEEL_R - 9)).stroke({width: 5, color: 0x475569});
    }
    // The belt pulley on the motor's shaft.
    drawPulley(g);
};

export default {
    type: 'motor',
    build: view => {
        view.art.addChild(make(drawHousing));
        view.parts.wheel = view.art.addChild(make(drawWheel));
        view.parts.wheel.y = WHEEL_Y;
        view.parts.hum = view.art.addChild(new Graphics().circle(0, 0, WHEEL_R + 8).stroke({width: 4, color: CURRENT, alpha: 0.8}));
        view.parts.hum.y = WHEEL_Y;
        view.parts.hum.visible = false;
    },
    sync: (view, inst) => {
        view.parts.wheel.rotation = inst.state.wheel.angle - view.rotation;
        const hum = view.parts.hum;
        hum.visible = inst.state.powered && !inst.state.jammed;
        if (hum.visible) {
            const t = (performance.now() % 400) / 400;
            hum.scale.set(1 + t * 0.25);
            hum.alpha = 1 - t;
        }
    }
};

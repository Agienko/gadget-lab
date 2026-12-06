/**
 * Registry of part views. A view module is:
 *   type             part type
 *   draw(g, params)  static picture drawn into one Graphics (simple parts), or
 *   build(view, params)  adds children to view.art, keeps animated pieces in view.parts
 *   sync(view, inst, dt) optional: follows the physics state while the machine runs
 *   followBody       false when the view must not move/rotate with the body (seesaw)
 *   keepWhenRemoved  true when sync handles removal itself (balloon)
 *   iconExtraWidth   extra room for icons (fan blades)
 *   optionLook(key, value)  optional: {fill, dark} for the editor button of an option value (pipe colours)
 * view.look is per-build scratch state for sync (reset on every build).
 */

import ball from "./ball/ball.view.js";
import heavyBall from "./heavyBall/heavyBall.view.js";
import bouncyBall from "./bouncyBall/bouncyBall.view.js";
import crate from "./crate/crate.view.js";
import domino from "./domino/domino.view.js";
import balloon from "./balloon/balloon.view.js";
import plank from "./plank/plank.view.js";
import wall from "./wall/wall.view.js";
import trampoline from "./trampoline/trampoline.view.js";
import seesaw from "./seesaw/seesaw.view.js";
import fan from "./fan/fan.view.js";
import conveyor from "./conveyor/conveyor.view.js";
import spikes from "./spikes/spikes.view.js";
import basket from "./basket/basket.view.js";
import bucket from "./bucket/bucket.view.js";
import button from "./button/button.view.js";
import lamp from "./lamp/lamp.view.js";
import star from "./star/star.view.js";
import rope from "./rope/rope.view.js";
import hook from "./hook/hook.view.js";
import scissors from "./scissors/scissors.view.js";
import pipe from "./pipe/pipe.view.js";
import pulley from "./pulley/pulley.view.js";
import hoist from "./hoist/hoist.view.js";
import spring from "./spring/spring.view.js";
import ramp from "./ramp/ramp.view.js";
import battery from "./battery/battery.view.js";
import wire from "./wire/wire.view.js";
import switchPart from "./switch/switch.view.js";
import pushButton from "./pushButton/pushButton.view.js";
import bulb from "./bulb/bulb.view.js";
import motor from "./motor/motor.view.js";
import gear from "./gear/gear.view.js";
import belt from "./belt/belt.view.js";
import paddleWheel from "./paddleWheel/paddleWheel.view.js";
import winch from "./winch/winch.view.js";
import gate from "./gate/gate.view.js";
import drawbridge from "./drawbridge/drawbridge.view.js";
import rack from "./rack/rack.view.js";
import magnet from "./magnet/magnet.view.js";
import magnetBall from "./magnetBall/magnetBall.view.js";
import barMagnet from "./barMagnet/barMagnet.view.js";
import rocket from "./rocket/rocket.view.js";
import candle from "./candle/candle.view.js";
import fuse from "./fuse/fuse.view.js";
import piezo from "./piezo/piezo.view.js";
import steamEngine from "./steamEngine/steamEngine.view.js";
import generator from "./generator/generator.view.js";
import solarPanel from "./solarPanel/solarPanel.view.js";

const LIST = [ball, heavyBall, bouncyBall, crate, domino, balloon, plank, wall, trampoline, seesaw, fan, conveyor, spikes, basket, bucket, button, lamp, star, rope, hook, scissors, pipe, pulley, hoist, spring, ramp, battery, wire, switchPart, pushButton, piezo, bulb, motor, magnet, gear, belt, paddleWheel, winch, gate, drawbridge, rack, magnetBall, barMagnet, rocket, candle, fuse, steamEngine, generator, solarPanel];

export const PART_VIEWS = Object.fromEntries(LIST.map(view => [view.type, view]));

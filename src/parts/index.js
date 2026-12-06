/**
 * Registry of part physics. Each part type lives in its own folder:
 *   src/parts/<type>/<type>.js       physics and behaviour (runs headless in tests)
 *   src/parts/<type>/<type>.view.js  how it looks (see views.js)
 * To add a part: create both files, list them here and in views.js, add its name (and option labels,
 * if it has editor options) to src/i18n/uk.js. Nothing else needs to know about it.
 * The definition format is described in src/sim/parts.js.
 */

import ball from "./ball/ball.js";
import heavyBall from "./heavyBall/heavyBall.js";
import bouncyBall from "./bouncyBall/bouncyBall.js";
import crate from "./crate/crate.js";
import domino from "./domino/domino.js";
import balloon from "./balloon/balloon.js";
import plank from "./plank/plank.js";
import wall from "./wall/wall.js";
import trampoline from "./trampoline/trampoline.js";
import seesaw from "./seesaw/seesaw.js";
import fan from "./fan/fan.js";
import conveyor from "./conveyor/conveyor.js";
import spikes from "./spikes/spikes.js";
import basket from "./basket/basket.js";
import bucket from "./bucket/bucket.js";
import button from "./button/button.js";
import lamp from "./lamp/lamp.js";
import star from "./star/star.js";
import rope from "./rope/rope.js";
import hook from "./hook/hook.js";
import scissors from "./scissors/scissors.js";
import pipe from "./pipe/pipe.js";
import pulley from "./pulley/pulley.js";
import hoist from "./hoist/hoist.js";
import spring from "./spring/spring.js";
import ramp from "./ramp/ramp.js";
import battery from "./battery/battery.js";
import wire from "./wire/wire.js";
import switchPart from "./switch/switch.js";
import pushButton from "./pushButton/pushButton.js";
import bulb from "./bulb/bulb.js";
import motor from "./motor/motor.js";
import gear from "./gear/gear.js";
import belt from "./belt/belt.js";
import paddleWheel from "./paddleWheel/paddleWheel.js";
import winch from "./winch/winch.js";
import gate from "./gate/gate.js";
import drawbridge from "./drawbridge/drawbridge.js";
import rack from "./rack/rack.js";
import magnet from "./magnet/magnet.js";
import magnetBall from "./magnetBall/magnetBall.js";
import barMagnet from "./barMagnet/barMagnet.js";
import rocket from "./rocket/rocket.js";
import candle from "./candle/candle.js";
import fuse from "./fuse/fuse.js";
import piezo from "./piezo/piezo.js";
import steamEngine from "./steamEngine/steamEngine.js";
import generator from "./generator/generator.js";
import solarPanel from "./solarPanel/solarPanel.js";

const LIST = [ball, heavyBall, bouncyBall, crate, domino, balloon, plank, wall, trampoline, seesaw, fan, conveyor, spikes, basket, bucket, button, lamp, star, rope, hook, scissors, pipe, pulley, hoist, spring, ramp, battery, wire, switchPart, pushButton, piezo, bulb, motor, magnet, gear, rack, belt, paddleWheel, winch, gate, drawbridge, magnetBall, barMagnet, rocket, candle, fuse, steamEngine, generator, solarPanel];
// The order is also the order of the editor's part grid.

export const PARTS = Object.fromEntries(LIST.map(def => [def.type, def]));

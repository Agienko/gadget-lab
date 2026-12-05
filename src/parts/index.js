/**
 * Registry of part physics. Each part type lives in its own folder:
 *   src/parts/<type>/<type>.js       physics and behaviour (runs headless in tests)
 *   src/parts/<type>/<type>.view.js  how it looks (see views.js)
 * To add a part: create both files, list them here and in views.js, add its name to src/i18n/uk.js.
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
import button from "./button/button.js";
import lamp from "./lamp/lamp.js";
import star from "./star/star.js";
import rope from "./rope/rope.js";
import scissors from "./scissors/scissors.js";
import pipe from "./pipe/pipe.js";

const LIST = [ball, heavyBall, bouncyBall, crate, domino, balloon, plank, wall, trampoline, seesaw, fan, conveyor, spikes, basket, button, lamp, star, rope, scissors, pipe];

export const PARTS = Object.fromEntries(LIST.map(def => [def.type, def]));

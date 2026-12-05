/**
 * Registry of part views. A view module is:
 *   type             part type
 *   draw(g, params)  static picture drawn into one Graphics (simple parts), or
 *   build(view, params)  adds children to view.art, keeps animated pieces in view.parts
 *   sync(view, inst, dt) optional: follows the physics state while the machine runs
 *   followBody       false when the view must not move/rotate with the body (seesaw)
 *   keepWhenRemoved  true when sync handles removal itself (balloon)
 *   iconExtraWidth   extra room for icons (fan blades)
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
import button from "./button/button.view.js";
import lamp from "./lamp/lamp.view.js";
import star from "./star/star.view.js";
import rope from "./rope/rope.view.js";
import scissors from "./scissors/scissors.view.js";
import pipe from "./pipe/pipe.view.js";

const LIST = [ball, heavyBall, bouncyBall, crate, domino, balloon, plank, wall, trampoline, seesaw, fan, conveyor, spikes, basket, button, lamp, star, rope, scissors, pipe];

export const PART_VIEWS = Object.fromEntries(LIST.map(view => [view.type, view]));

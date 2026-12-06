# Gadget Lab

Browser physics puzzle game: build a chain-reaction machine from parts and press **Start**.
PixiJS 8 + matter-js + GSAP + @pixi/sound. All art and sounds are generated in code for now.

## Commands

```bash
npm install
npm run dev          # dev server
npm run build        # production build to dist/
npm run test:run     # checks every built-in level is valid and solvable
npm run pack-assets  # pack assets-source/ into public/assets (for future real art/sounds)
```

## Structure

| Path | What |
|---|---|
| `src/sim/parts.js` | Physics of every part (no rendering) — add new part types here |
| `src/sim/simulation.js` | One machine run: fixed 120 Hz step, collisions, goals, win |
| `src/sim/placement.js` | Overlap / board-bounds checks for placing parts |
| `src/view/part-views.js` | How each part looks (PixiJS Graphics) |
| `src/game/board.js` | Playing field: drag & drop, rotate, select, run/stop |
| `src/game/link-tool.js` | Putting a belt or a wire on (tap two axles / two contacts) |
| `src/game/board-overlays.js`, `board-fx.js` | Build-mode hints (contacts, turn arrows, links); sounds and effects while running |
| `src/parts/<type>/` | One part: physics, look, sounds and editor options (format in `src/sim/parts.js`) |
| `src/i18n/uk.js` | All Ukrainian texts: part names, editor option labels, editor texts |
| `src/scenes/` | Menu, level select, play, editor |
| `src/levels/*.json` | Built-in levels, loaded in file-name order |
| `src/audio/audio.js` | Synthesised sounds registered in @pixi/sound (aliases can be replaced with files) |
| `scripts/` | Dev tools: `check-level.js` (all the level tests for one file), `sim-level.js` (run a level headless), `search-solution.js` (find working placements), `trace.mjs` (print a part's path for a given solution), `rate-levels.js` (rate level difficulty 1–5 gears; `--write` stores it in the level JSON — run after adding or changing a level) |

Screen: fixed 1920×1080 landscape, scaled to fit. On phones in portrait an overlay asks to rotate.

## Adding a level

1. In the game: **Мої рівні → Новий рівень**, build it in the editor.
2. Set what the player gets on the **Гравцю** tab, press **Тест** and solve it (this records `solution`).
3. **Експорт** downloads `<id>.json`. Prefix it with its number in the game (e.g. `38-my-level.json`) and put it in `src/levels/`.
   The file name only sets the order; `id` stays the plain name (`my-level`): player progress is stored by it, so don't change it later.
4. `node scripts/check-level.js src/levels/38-my-level.json` checks just this level; `npm run test:run` checks every level is valid, not solved without the player, and solved by its `solution`.

Level format (all coordinates in board pixels, board is 1600×900, angles in degrees):

```json
{
  "id": "my-level", "name": "...", "goal": "...", "intro": "...", "hint": "...", "theme": "lab|garden|workshop|sky",
  "parts": [{"id": "ball", "type": "ball", "x": 200, "y": 200, "angle": 0, "params": {}}],
  "inventory": [{"type": "plank", "params": {"len": 260}, "count": 2}],
  "solution": [{"type": "plank", "x": 600, "y": 550, "angle": 25, "params": {"len": 260}}]
}
```

Goals: a `basket` (param `accept`: `ball`, `crate`, `balloon`, `metal`, `any`), or a `lamp` / `bulb` / `button` with `"goal": true`.
Buttons switch the parts listed in `params.links` (fan, conveyor, lamp, scissors, spring, switch, candle, rocket).
A spring fires on touch, or only from a linked button with `"touch": false`. A ramp faces right; `"dir": -1` mirrors it.
A hoist (`Блок з мотузкою`) takes the rope lengths `left` and `right`. Stars are optional pickups for the 3-star rating.

### Electricity

Current flows only around a closed loop: from the battery's `+` (right end) through the parts and back to its `−` (left end).
`src/sim/circuit.js` solves it as a tiny resistor network (Kirchhoff's laws), re-solved only when a switch changes. So:
an open loop gives nothing, two bulbs in a row both shine, and a wire straight from `+` to `−` (short circuit) leaves nothing else working.
A `wire` is put on two copper contacts by tapping them, like a belt on two axles (`from`/`fromPole`, `to`/`toPole`, see `src/sim/links.js`); a contact holds one wire at most, so a wire can not take current from a loop that is already wired. Parts whose contacts touch (within 22 px) are joined too.
Bulb, motor and magnet have two contacts: current goes in one and out of the other.
In build mode the contacts show as dots: green = touching another part.

| Part | Behaviour |
|---|---|
| `battery` | Source of current: `+` on the right, `−` on the left |
| `wire` | Joins two contacts, reaches up to `max` (700); sags under its own weight (drawn only), not solid |
| `switch` (`Вимикач`) | Flips on/off each time something hits its lever (or a linked button fires); param `on` |
| `pushButton` (`Електрокнопка`) | Conducts only while something presses it |
| `bulb` (`Лампочка`) | Shines with current; `"goal": true` makes it the level goal |
| `motor` (`Електромотор`) | Its wheel spins with current and throws what touches it; `dir`: 1 / -1 |
| `magnet` (`Електромагніт`) | With current pulls metal parts (the heavy ball) to its face |

A basket with `accept: "metal"` takes only the heavy ball.
| `generator` (`Генератор`) | A source of current like a battery (`+` right, `−` left), but only while a belt turns its axle |
| `solarPanel` (`Сонячна панель`) | A source of current while a shining bulb or a lamp that is on is close in front of its face (bulb 420 px, lamp 480 px) and nothing solid casts a shadow on it. A bulb on the panel's own wires does not count |

### Magnets

| Part | Behaviour |
|---|---|
| `barMagnet` (`Магніт`) | A permanent magnet; its face (down at angle 0) is `pole` `N` (red) or `S` (blue). Pulls iron (heavy ball) with either pole; a magnet ball of the other colour is pulled, of the same colour pushed away. Acts only in front of its face, within 260 px, stronger the closer |
| `magnetBall` (`Магнітна кулька`) | A ball (counts as `ball` for baskets and pipes) that is a magnet: `pole` `N` red or `S` blue. The electromagnet pulls it too |

### Fire, steam and jets

Flames: a lit candle, and the exhaust of a flying rocket. A flame burns through a rope it touches (after ¼ s),
lights an unlit candle or a rocket's fuse next to it, pops a balloon and heats a steam engine's boiler.

| Part | Behaviour |
|---|---|
| `candle` (`Свічка`) | Burns (`lit: true`) or waits (`lit: false`) until a flame touches its wick or a linked button lights it |
| `rocket` (`Ракета`) | Waits on its pad until lit: by a flame at its tail, a linked button or (`touch: true`) anything that bumps it. Then it flies nose first (local +x) for 1¼ s keeping its direction, its exhaust is a flame; after that it falls |
| `steamEngine` (`Паровий двигун`) | A flame under the boiler (between the legs) makes it boil after 1¼ s; then its flywheel turns like a motor's pulley (put a belt on it). Without the flame it cools down and stops. `dir`: 1 / -1 |
| `piezo` (`П'єзокнопка`) | Each new press makes a spark (a flame for 0.3 s) on top of its post; `side`: 1 right, -1 left |
| `fuse` (`Бікфордів шнур`) | Put on two **fire points** by tapping them, like a wire on two contacts: `from`/`fromPoint`, `to`/`toPoint`. Fire points (`def.firePoints`): a candle's wick, a piezo spark, a rocket's tail, the middle of a rope. One point holds several cords, so fire is passed on through a candle. Reaches up to `max` (700) and sags. A flame touching it anywhere lights it; the fire runs to both ends (240 px/s) and burns at each end for ¾ s, lighting what the cord is put on |

A motor fed by a generator that the same motor turns does not drive its belt (no perpetual motion).

### Gears and belts

A motor with current turns other parts through gears and belts (`src/sim/drive.js`, also a tiny network, re-solved only when a motor's current changes).
Every part that turns has an axle with a belt pulley: the motor, a gear, both rollers of a driven conveyor, a paddle wheel, a winch drum, a gate, a drawbridge hinge.

- **Gears** turn each other when their teeth touch: the distance between the axles is the sum of the radii (±10 px).
  The driven one turns the **other way**, and slower when it is bigger (`ω2 = −ω1 · r1 / r2`). The board turns gears at the start so their teeth fall into each other's gaps.
  The motor has no teeth: it drives only through a belt. Its gearbox turns the belt slowly (`MOTOR_OMEGA`) while its rubber wheel spins fast.
- A **toothed rack** slides along when a gear stands on its teeth (the gear's axle at its radius above the rack's rim line, ±10 px).
  It moves at the gear's rim speed, the way the gear's bottom moves, and its ends push things. It stops once it runs out of teeth under the gear.
  Gears only pass the turning on: to push things use a rack, a paddle wheel, a conveyor...
- **Belts** are put on by tapping: tap the belt in the inventory, the axles light up, tap the first axle, then the second.
  The belt lies exactly between them and follows when a part moves; stretched past its `max` it slips off (back to the inventory).
  A belt turns the second axle the same way at the same speed; tap a placed belt and the orange ✕ button crosses it: then it turns the other way.
- Gears in a ring that can not agree (three gears all touching) or two motors pulling against each other jam the whole train: it stops, the motor stalls, the gears tremble red.
- In build mode orange arrows show which way every axle will turn (and a rack slide) once started (a red ring: jammed), green dots mark where gears mesh.

A belt in a level file names what it is put on, its position follows from that:

```json
{"id": "b1", "type": "belt", "from": "motor", "to": "gear1", "toAxle": 0, "cross": true, "params": {"max": 500}}
```

`fromAxle` / `toAxle` pick the axle of a part with two (a driven conveyor: 0 left roller, 1 right roller). In the inventory a belt is `{"type": "belt", "params": {"max": 500}}`.

| Part | Behaviour |
|---|---|
| `gear` (`Шестерня`) | `r`: 40 (small, 8 teeth) or 70 (big, 14 teeth) |
| `rack` (`Зубчаста рейка`) | `len`; rotatable; slides when a gear meshes with its teeth, pushes with its ends |
| `belt` (`Ремінь`) | Joins two axles, stretches up to `max`, `cross` to reverse; not solid |
| `paddleWheel` (`Колесо з лопатками`) | Turns only when driven; its paddles bat away what they hit |
| `conveyor` with `"driven": true` | No motor of its own: runs only while its rollers are turned; direction and speed come from them |
| `winch` (`Лебідка`) | Turned clockwise winds the rope and lifts its pan; the other way lets it down to where it started; param `len` (rope) |
| `gate` (`Ворота`) | While its pulley turns (either way) the door slides up and stays open; param `h` |
| `drawbridge` (`Підйомний міст`) | Stands raised; while its pulley turns (either way) it comes down level and stays; `len`, `dir` 1 hinge left / -1 right |

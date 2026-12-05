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
| `src/scenes/` | Menu, level select, play, editor |
| `src/levels/*.json` | Built-in levels, loaded in file-name order |
| `src/audio/audio.js` | Synthesised sounds registered in @pixi/sound (aliases can be replaced with files) |
| `scripts/` | Dev tools: `sim-level.js` (run a level headless), `search-solution.js` (find working placements) |

Screen: fixed 1920×1080 landscape, scaled to fit. On phones in portrait an overlay asks to rotate.

## Adding a level

1. In the game: **Мої рівні → Новий рівень**, build it in the editor.
2. Set what the player gets on the **Гравцю** tab, press **Тест** and solve it (this records `solution`).
3. **Експорт** downloads `<id>.json`. Rename it with a number prefix (e.g. `11-my-level.json`) and put it in `src/levels/`.
4. `npm run test:run` checks the level is valid, not solved without the player, and solved by its `solution`.

Level format (all coordinates in board pixels, board is 1600×900, angles in degrees):

```json
{
  "id": "11-my-level", "name": "...", "goal": "...", "intro": "...", "hint": "...", "theme": "lab|garden|workshop|sky",
  "parts": [{"id": "ball", "type": "ball", "x": 200, "y": 200, "angle": 0, "params": {}}],
  "inventory": [{"type": "plank", "params": {"len": 260}, "count": 2}],
  "solution": [{"type": "plank", "x": 600, "y": 550, "angle": 25, "params": {"len": 260}}]
}
```

Goals: a `basket` (param `accept`: `ball`, `crate`, `balloon`, `any`), or a `lamp` / `button` with `"goal": true`.
Buttons switch the parts listed in `params.links` (fan, conveyor, lamp). Stars are optional pickups for the 3-star rating.

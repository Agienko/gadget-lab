import {PARTS} from "../parts/index.js";

/**
 * Part lookup and instantiation. The part types themselves live one per folder
 * in src/parts/<type>/<type>.js (registry: src/parts/index.js). No rendering here:
 * this runs both in the browser and headless in tests (see tests/levels.test.js).
 *
 * A part definition:
 *   type        part type name
 *   tags        what the part is ("ball", "dynamic"...), used by goals
 *   dynamic     true when the part moves during simulation
 *   rotatable   whether the player may rotate it
 *   resizable   params the editor may resize (optional)
 *   defaults    default params
 *   size(p)     unrotated width/height (hit area, icons)
 *   create(spec)            → {body, bodies, constraints, state}
 *   step(inst, sim)         before each physics step (forces)
 *   after(inst, sim)        after each physics step
 *   collide(inst, own, other, pair, sim, phase)  phase: 'start' | 'active'
 *   toggle(inst, sim)       switched by a linked button
 *   goal(inst)              undefined → not a goal, otherwise true/false
 *   electric                contacts, source, closed(inst), power(...): see src/sim/circuit.js
 *   drive                   axles, ends, source(inst), spin(...): gears and belts, see src/sim/drive.js
 *   sounds      optional: {impact} sound when it hits something (default 'hit'), {power} when current comes on
 *   editor      optional, how the level editor offers the part:
 *     palette     variants in the part grid, e.g. [{params: {len: 260}}, {params: {len: 420}}] (default [{}])
 *     inventory   false: the player can not be given it (goals, walls...)
 *     options     buttons for the selected part, in order. Each one is either
 *                 {key, values, wide?, colors?, when?}: a tap sets params[key] to the next of values;
 *                   labels come from PART_OPTIONS in src/i18n/uk.js, colors maps a value to a COLORS name,
 *                   when(params) hides the button
 *                 {action: 'link' | 'cross', ...}: a board action (link a button, cross a belt)
 */

export {PARTS};
export {rad} from "../parts/shared/physics.js";

export const getPart = type => {
    const def = PARTS[type];
    if (!def) throw new Error(`Unknown part type: ${type}`);
    return def;
};

/** Normalised copy of a part spec: fills default params and angle. */
export const normalizeSpec = spec => {
    const def = getPart(spec.type);
    return {
        ...spec,
        angle: spec.angle ?? 0,
        params: {...def.defaults, ...structuredClone(spec.params ?? {})}
    };
};

/** Build bodies for a spec and tag every body with its instance. */
export const instantiate = rawSpec => {
    const spec = normalizeSpec(rawSpec);
    const def = getPart(spec.type);
    const made = def.create(spec);
    const inst = {
        id: spec.id,
        spec,
        def,
        body: made.body,
        bodies: made.bodies,
        constraints: made.constraints ?? [],
        state: made.state ?? {},
        removed: false
    };
    for (const b of inst.bodies) {
        b.plugin.inst = inst;
        for (const p of b.parts) {
            p.plugin.inst = inst;
            if (p !== b) p.plugin.role = b.plugin.role;
        }
    }
    return inst;
};

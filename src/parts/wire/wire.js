import {rad, rect} from "../shared/physics.js";
import {terminalsOf} from "../../sim/circuit.js";

export const WIRE_H = 10;
/** Shortest wire: two contacts closer than this simply touch. */
export const WIRE_MIN = 0;
/** How close to a contact a tap must be to put a wire on it. */
export const TERMINAL_PICK = 40;

/** Whether a wire between two contacts fits its length. */
export const wireFits = (len, params) => len >= WIRE_MIN && len <= params.max;

/**
 * A flexible wire, put on two contacts by tapping them, like a belt on two axles:
 * from / fromPole and to / toPole (part ids and their poles); a contact holds one
 * wire at most. It carries current between exactly those two contacts and reaches up to params.max. It sags under
 * its own weight (only drawn: src/parts/wire/wire.view.js); its position, angle
 * and length (len) follow the contacts (src/sim/links.js). Not solid: balls pass
 * through it.
 */
export default {
    type: 'wire',
    tags: ['wire', 'static', 'electric'],
    dynamic: false,
    rotatable: false,
    defaults: {max: 700},
    size: (p, spec) => ({w: Math.max(spec?.len ?? 120, 40), h: WIRE_H + 6}),
    electric: {
        wire: true,
        contacts: () => []
    },
    // points is wrapped: circuit.js and this file import each other.
    link: {points: spec => terminalsOf(spec), keys: ['fromPole', 'toPole'], fits: wireFits, pick: TERMINAL_PICK,
        // One wire per contact: a wire can not take current from a loop that is already wired.
        exclusive: true},
    create: spec => {
        // Only a marker for the simulation: it touches nothing, so it is a thin line between the contacts.
        const body = rect(spec.x, spec.y, Math.max(1, spec.len ?? 100), 2, {
            isStatic: true, isSensor: true, angle: rad(spec.angle ?? 0),
            collisionFilter: {group: 0, category: 0, mask: 0}
        });
        return {body, bodies: [body]};
    }
};

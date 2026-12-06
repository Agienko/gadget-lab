import {COLORS} from "../ui/theme.js";
import {getPart} from "../sim/parts.js";
import {linkPointAt, linkPoints} from "../sim/links.js";
import {audio} from "../audio/audio.js";

/** How far a wire being stretched sags in the middle, for a given span. */
export const previewSag = len => Math.min(80, 20 + len * 0.12);

/**
 * Putting a belt or a wire on: tap it in the inventory, the points it can go on
 * light up (axles for a belt, contacts for a wire), tap the first point, then the
 * second; a tap off any point cancels.
 * A wire goes only on free contacts (one wire per contact); a tap on a taken one says so.
 * Sends board event 'attach' {type, step} with the step ('first' | 'second' | 'far' | 'busy' | null) for hints.
 * The board creates the part itself through onPlace({type, params, item, from, to}).
 */
export class LinkTool {
    constructor({board, layer, onPlace}) {
        this.board = board;
        this.layer = layer;
        this.onPlace = onPlace;
        this.pick = null;
    }

    get active() {
        return !!this.pick;
    }

    #send(step) {
        this.board.events.send('attach', {type: this.pick?.type, step});
    }

    start(type, params, item) {
        this.pick = {type, params: params ?? {}, item, from: null};
        this.draw();
        audio.play('pick');
        this.#send('first');
    }

    cancel() {
        if (!this.pick) return;
        const type = this.pick.type;
        this.pick = null;
        this.layer.clear();
        this.board.events.send('attach', {type, step: null});
    }

    #fits(a, b) {
        const {type, params} = this.pick;
        const def = getPart(type);
        return def.link.fits(Math.hypot(b.x - a.x, b.y - a.y), {...def.defaults, ...params});
    }

    tap(p) {
        const pick = this.pick;
        const point = linkPointAt(pick.type, this.board.specs, p, pick.from?.id);
        if (!point) {
            // A contact that already has a wire: say so and keep waiting for a free one.
            if (linkPointAt(pick.type, this.board.specs, p, pick.from?.id, {all: true})) {
                audio.play('error');
                this.#send('busy');
                return;
            }
            audio.play('click');
            this.cancel();
            return;
        }
        if (!pick.from) {
            pick.from = point;
            audio.play('press');
            this.draw(point);
            this.#send('second');
            return;
        }
        if (!this.#fits(pick.from, point)) {
            audio.play('error');
            this.#send('far');
            return;
        }
        const {type, params, item, from} = pick;
        this.cancel();
        audio.play('place');
        this.onPlace({type, params, item, from, to: point});
    }

    /** Glowing points, and the belt or wire being stretched towards the pointer once the first point is picked. */
    draw(pointer) {
        const g = this.layer.clear();
        const pick = this.pick;
        if (!pick) return;
        const wire = pick.type === 'wire';
        const r = wire ? 22 : 34;
        for (const a of linkPoints(pick.type, this.board.specs)) {
            if (a.id === pick.from?.id) continue;
            g.circle(a.x, a.y, r).fill({color: COLORS.primary, alpha: 0.18}).stroke({width: 5, color: COLORS.primary});
        }
        if (!pick.from) return;
        const {x, y} = pick.from;
        g.circle(x, y, r).fill({color: COLORS.green, alpha: 0.3}).stroke({width: 5, color: COLORS.greenDark});
        if (!pointer) return;
        const target = linkPointAt(pick.type, this.board.specs, pointer, pick.from.id) ?? pointer;
        const ok = this.#fits(pick.from, target);
        const style = {width: 8, color: ok ? COLORS.green : COLORS.red, alpha: 0.75, cap: 'round'};
        if (!wire) {
            g.moveTo(x, y).lineTo(target.x, target.y).stroke(style);
            return;
        }
        // A wire hangs down between the two ends.
        const sag = ok ? previewSag(Math.hypot(target.x - x, target.y - y)) : 0;
        g.moveTo(x, y).quadraticCurveTo((x + target.x) / 2, (y + target.y) / 2 + sag * 2, target.x, target.y).stroke(style);
    }
}

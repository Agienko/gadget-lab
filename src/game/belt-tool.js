import {COLORS} from "../ui/theme.js";
import {allAxles, axleAt, beltFits} from "../sim/drive.js";
import {audio} from "../audio/audio.js";

/**
 * Putting a belt on: tap the belt in the inventory, the axles light up,
 * tap the first axle, then the second; a tap off any axle cancels.
 * Sends board event 'belt' with the step ('first' | 'second' | 'far' | null) for hints.
 * The board creates the belt itself through onPlace({params, item, from, to}).
 */
export class BeltTool {
    constructor({board, layer, onPlace}) {
        this.board = board;
        this.layer = layer;
        this.onPlace = onPlace;
        this.pick = null;
    }

    get active() {
        return !!this.pick;
    }

    start(params, item) {
        this.pick = {params: params ?? {}, item, from: null};
        this.draw();
        audio.play('pick');
        this.board.events.send('belt', 'first');
    }

    cancel() {
        if (!this.pick) return;
        this.pick = null;
        this.layer.clear();
        this.board.events.send('belt', null);
    }

    tap(p) {
        const pick = this.pick;
        const axle = axleAt(this.board.specs, p, pick.from?.id);
        if (!axle) {
            audio.play('click');
            this.cancel();
            return;
        }
        if (!pick.from) {
            pick.from = axle;
            audio.play('press');
            this.draw(axle);
            this.board.events.send('belt', 'second');
            return;
        }
        if (!beltFits(Math.hypot(axle.x - pick.from.x, axle.y - pick.from.y), pick.params)) {
            audio.play('error');
            this.board.events.send('belt', 'far');
            return;
        }
        const {params, item, from} = pick;
        this.cancel();
        audio.play('place');
        this.onPlace({params, item, from, to: axle});
    }

    /** Glowing axles, and the belt being stretched towards the pointer once the first axle is picked. */
    draw(pointer) {
        const g = this.layer.clear();
        const pick = this.pick;
        if (!pick) return;
        for (const a of allAxles(this.board.specs)) {
            if (a.id === pick.from?.id) continue;
            g.circle(a.x, a.y, 34).fill({color: COLORS.primary, alpha: 0.18}).stroke({width: 5, color: COLORS.primary});
        }
        if (!pick.from) return;
        const {x, y} = pick.from;
        g.circle(x, y, 34).fill({color: COLORS.green, alpha: 0.3}).stroke({width: 5, color: COLORS.greenDark});
        if (pointer) {
            const target = axleAt(this.board.specs, pointer, pick.from.id) ?? pointer;
            const ok = beltFits(Math.hypot(target.x - x, target.y - y), pick.params);
            g.moveTo(x, y).lineTo(target.x, target.y).stroke({width: 8, color: ok ? COLORS.green : COLORS.red, alpha: 0.75, cap: 'round'});
        }
    }
}

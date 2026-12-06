import {Container, Rectangle} from "pixi.js";
import {gsap} from "gsap";
import {getPart, normalizeSpec, rad} from "../sim/parts.js";
import {PART_VIEWS} from "../parts/views.js";
import {make} from "../parts/shared/draw.js";
import {killTweensDeep} from "../ui/widgets.js";

/**
 * How every part looks. The drawing of each type lives in
 * src/parts/<type>/<type>.view.js (registry and format: src/parts/views.js).
 * A PartView is placed at its spec in build mode and follows its physics
 * instance while the machine runs.
 */

const getView = type => {
    const view = PART_VIEWS[type];
    if (!view) throw new Error(`No view for part type: ${type}`);
    return view;
};

export class PartView extends Container {
    constructor(spec) {
        super();
        this.def = getPart(spec.type);
        this.art = new Container();
        this.addChild(this.art);
        this.fx = [];
        this.applySpec(spec);
    }

    applySpec(rawSpec) {
        const spec = normalizeSpec(rawSpec);
        // Belts and wires also rebuild when their length or crossing changes (kept outside params).
        const look = s => JSON.stringify([s?.params, s?.len, s?.cross]);
        const paramsChanged = look(spec) !== look(this.spec);
        this.spec = spec;
        if (paramsChanged || !this.built) this.#build();
        this.position.set(spec.x, spec.y);
        this.rotation = rad(spec.angle);
        const {w, h} = this.def.size(spec.params, spec);
        const pad = 18;
        this.hitArea = new Rectangle(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2);
    }

    #build() {
        this.built = true;
        this.art.removeChildren().forEach(c => c.destroy());
        this.art.rotation = 0;
        this.parts = {};
        this.look = {};
        const view = getView(this.spec.type);
        if (view.build) view.build(this, this.spec.params);
        else this.art.addChild(make(view.draw, this.spec.params));
    }

    /** Back to the spec pose and the initial look (after Stop). */
    resetVisual() {
        killTweensDeep(this);
        this.visible = true;
        this.alpha = 1;
        this.scale.set(1);
        this.#build();
        this.applySpec(this.spec);
    }

    /** Build mode, every frame: parts that move on their own (a wire swinging) keep moving. */
    idle(dt) {
        getView(this.spec.type).idle?.(this, dt);
    }

    /** Follow the physics instance while the machine runs. */
    sync(inst, dt) {
        const view = getView(this.spec.type);
        if (inst.removed && !view.keepWhenRemoved) {
            this.visible = false;
            return;
        }
        if (this.def.dynamic && view.followBody !== false) {
            this.position.set(inst.body.position.x, inst.body.position.y);
            this.rotation = inst.body.angle;
        }
        view.sync?.(this, inst, dt);
    }

    bounce() {
        const pad = this.parts.pad;
        if (!pad) return;
        gsap.fromTo(pad, {y: 8}, {y: 0, duration: 0.4, ease: 'elastic.out(1.2, 0.3)'});
    }
}

/** A small preview of a part type, scaled to fit a box (inventory, palette). */
export const partIcon = (type, params, box = 80) => {
    const view = new PartView({id: 'icon', type, x: 0, y: 0, angle: 0, params});
    const {w, h} = view.def.size(view.spec.params);
    const extra = getView(type).iconExtraWidth ?? 1;
    view.scale.set(Math.min(1, box / (w * extra), box / h));
    view.eventMode = 'none';
    view.hitArea = null;
    return view;
};

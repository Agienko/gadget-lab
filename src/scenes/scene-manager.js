import {Container, FillGradient, Graphics} from "pixi.js";
import {gsap} from "gsap";
import {DESIGN_HEIGHT, DESIGN_WIDTH} from "../constants/constants.js";
import {COLORS} from "../ui/theme.js";
import {destroyDeep, killTweensDeep} from "../ui/widgets.js";

/** Shows one scene at a time with a short fade. Scenes get the shared context. */
export class SceneManager {
    constructor(app, onChange) {
        this.app = app;
        this.onChange = onChange;
        const bg = new Graphics();
        const grad = new FillGradient({
            type: 'linear', start: {x: 0, y: 0}, end: {x: 0.3, y: 1},
            colorStops: [{offset: 0, color: COLORS.bgTop}, {offset: 1, color: COLORS.bgBottom}]
        });
        bg.rect(-2000, -1500, DESIGN_WIDTH + 4000, DESIGN_HEIGHT + 3000).fill(grad);
        for (let i = 0; i < 14; i++) {
            const x = (i * 377) % DESIGN_WIDTH;
            const y = (i * 241) % DESIGN_HEIGHT;
            bg.circle(x, y, 60 + (i * 37) % 120).fill({color: 0xffffff, alpha: 0.035});
        }
        app.stage.addChild(bg);
        this.root = app.stage.addChild(new Container());
        this.current = null;
        app.ticker.add(t => this.current?.update?.(Math.min(t.deltaMS, 50)));
    }

    go(SceneClass, args = {}) {
        const old = this.current;
        const scene = new SceneClass(this, args);
        this.current = scene;
        if (old) {
            old.eventMode = 'none';
            killTweensDeep(old);
            gsap.to(old, {alpha: 0, duration: 0.18, onComplete: () => destroyDeep(old)});
        }
        scene.alpha = 0;
        this.root.addChild(scene);
        gsap.to(scene, {alpha: 1, duration: 0.25, delay: old ? 0.1 : 0});
        this.onChange(scene);
        return scene;
    }
}

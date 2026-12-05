import {DESIGN_HEIGHT, DESIGN_WIDTH} from "../../constants/constants.js";

/**
 * Fixed landscape design (1920×1080) scaled to fit ("contain") and centred.
 * The game is never rotated: on touch devices in portrait a CSS overlay asks
 * to turn the device (see #rotate in style.css) and the game is paused.
 */
export class Resizer {
    static PORTRAIT_QUERY = '(orientation: portrait) and (pointer: coarse)';

    constructor(app) {
        this.app = app;
        this.width = DESIGN_WIDTH;
        this.height = DESIGN_HEIGHT;
        this.scale = 1;

        const update = () => this.update();
        (window.visualViewport ?? window).addEventListener('resize', update);
        window.addEventListener('resize', update);
        window.addEventListener('orientationchange', () => setTimeout(update, 100));

        const portrait = matchMedia(Resizer.PORTRAIT_QUERY);
        const onOrientation = () => portrait.matches ? app.ticker.stop() : app.ticker.start();
        portrait.addEventListener('change', onOrientation);
        onOrientation();

        this.update();
    }

    update() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const scale = Math.min(w / this.width, h / this.height);
        this.scale = scale;
        this.app.renderer.resize(w, h);
        this.app.stage.scale.set(scale);
        this.app.stage.position.set(Math.round((w - this.width * scale) / 2), Math.round((h - this.height * scale) / 2));
        this.app.render();
    }
}

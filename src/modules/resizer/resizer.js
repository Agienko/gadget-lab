import {DESIGN_HEIGHT, DESIGN_WIDTH} from "../../constants/constants.js";
import {UI} from "../../i18n/index.js";

/**
 * Fixed landscape design (1920×1080) scaled to fit ("contain") and centred.
 *
 * On touch devices held in portrait (often with rotation lock on) the stage is
 * turned 90° clockwise, so the game fills the screen once the device is laid on
 * its side with the top to the left. All input goes through toLocal(), so
 * pointer coordinates follow the rotation without extra code.
 */
export class Resizer {
    static PORTRAIT_QUERY = '(orientation: portrait) and (pointer: coarse)';

    constructor(app) {
        this.app = app;
        this.width = DESIGN_WIDTH;
        this.height = DESIGN_HEIGHT;
        this.scale = 1;
        this.rotated = false;
        this.portrait = matchMedia(Resizer.PORTRAIT_QUERY);
        this.hint = Resizer.#createHint();

        const update = () => this.update();
        (window.visualViewport ?? window).addEventListener('resize', update);
        window.addEventListener('resize', update);
        window.addEventListener('orientationchange', () => setTimeout(update, 100));
        this.portrait.addEventListener('change', update);

        this.update();
    }

    update() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const rotated = this.portrait.matches;
        const stage = this.app.stage;
        this.app.renderer.resize(w, h);

        if (rotated) {
            // Design x runs down the screen, design y runs right-to-left.
            const scale = Math.min(h / this.width, w / this.height);
            const ox = (w - this.height * scale) / 2;
            const oy = (h - this.width * scale) / 2;
            stage.rotation = Math.PI / 2;
            stage.scale.set(scale);
            stage.position.set(Math.round(ox + this.height * scale), Math.round(oy));
            this.scale = scale;
        } else {
            const scale = Math.min(w / this.width, h / this.height);
            stage.rotation = 0;
            stage.scale.set(scale);
            stage.position.set(Math.round((w - this.width * scale) / 2), Math.round((h - this.height * scale) / 2));
            this.scale = scale;
        }

        if (rotated !== this.rotated) {
            this.rotated = rotated;
            if (rotated) this.#showHint();
        }
        this.app.render();
    }

    /** Built here, not in index.html, so it never flashes before the CSS loads. */
    static #createHint() {
        const hint = document.createElement('div');
        hint.id = 'rotate';
        hint.innerHTML = `<div class="phone"></div><p>${UI.rotate}</p>`;
        document.body.appendChild(hint);
        return hint;
    }

    /** Brief "lay the device on its side" hint; it never blocks the game. */
    #showHint() {
        if (!this.hint) return;
        clearTimeout(this.hintTimer);
        this.hint.classList.add('show');
        const hide = () => {
            this.hint.classList.remove('show');
            this.hint.removeEventListener('pointerdown', hide);
        };
        this.hint.addEventListener('pointerdown', hide);
        this.hintTimer = setTimeout(hide, 2500);
    }
}

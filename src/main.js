import './style.css'
import './view/view.js'
import {gsap} from "gsap";
import {PixiPlugin} from "gsap/PixiPlugin";
import * as PIXI from 'pixi.js';
import {Application, Assets} from "pixi.js";
import {Resizer} from "./modules/resizer/resizer.js";
import {Game} from "./game/game.js";

gsap.registerPlugin(PixiPlugin);
PixiPlugin.registerPIXI(PIXI);

export const app = new Application();

(async () => {
    await app.init({
        background: '#1289ff',
        preference: 'webgl',
        autoDensity: true,
        resolution: window.devicePixelRatio || 1,
        antialias: false
    });
    new Resizer(app);
    await Assets.init({
        basePath: `${import.meta.env.BASE_URL}assets/`,
        manifest: 'manifest.json',
        texturePreference: {
            format: ['avif', 'webp', 'png']
        },
        loadOptions: {
            strategy: 'retry',
            retryCount: 20,
            retryDelay: 1000,
        },
        preferences: {
            crossOrigin: 'anonymous',
            preferCreateImageBitmap: false,
        }
    });
    await Assets.loadBundle('default');

    document.body.appendChild(app.canvas);
    const game = new Game(app.stage);
})();



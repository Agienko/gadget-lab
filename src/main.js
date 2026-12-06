import './style.css'
import {gsap} from "gsap";
import {PixiPlugin} from "gsap/PixiPlugin";
import * as PIXI from 'pixi.js';
import {Application, Assets, Rectangle} from "pixi.js";
import {Resizer} from "./modules/resizer/resizer.js";
import {SceneManager} from "./scenes/scene-manager.js";
import {MenuScene} from "./scenes/menu-scene.js";
import {audio} from "./audio/audio.js";
import {COLORS} from "./ui/theme.js";
import {enableAutoFullscreen} from "./ui/fullscreen/fullscreen.js";

document.addEventListener('contextmenu', event => event.preventDefault());

gsap.registerPlugin(PixiPlugin);
PixiPlugin.registerPIXI(PIXI);

export const app = new Application();

(async () => {
    await app.init({
        background: COLORS.bgBottom,
        preference: 'webgl',
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        antialias: true,
        resizeTo: undefined
    });
    document.body.appendChild(app.canvas);
    app.stage.eventMode = 'static';
    app.stage.hitArea = new Rectangle(-10000, -10000, 20000, 20000);
    new Resizer(app);
    enableAutoFullscreen();

    // Image/atlas assets packed by `npm run pack-assets` (not used by the code-drawn art yet).
    await Assets.init({
        basePath: `${import.meta.env.BASE_URL}assets/`,
        manifest: 'manifest.json',
        texturePreference: {format: ['avif', 'webp', 'png']},
        loadOptions: {strategy: 'retry', retryCount: 3, retryDelay: 500},
        preferences: {crossOrigin: 'anonymous', preferCreateImageBitmap: false}
    }).catch(e => console.warn('Assets init failed', e));
    await Assets.loadBundle('default').catch(e => console.warn('Assets bundle failed', e));

    await audio.init();
    // Browsers only start audio after a user gesture.
    const unlock = () => {
        audio.apply();
        window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock);

    const scenes = new SceneManager(app);
    scenes.go(MenuScene);
    if (import.meta.env.DEV) {
        // Debug handle for the browser console, e.g. __gadget.play(3) or __gadget.editor().
        const [{PlayScene}, {EditorScene, newLevel}, {BUILTIN_LEVELS}] = await Promise.all([
            import('./scenes/play-scene.js'), import('./scenes/editor-scene.js'), import('./levels/index.js')
        ]);
        window.__gadget = {
            app, scenes,
            play: i => scenes.go(PlayScene, {level: BUILTIN_LEVELS[i], list: BUILTIN_LEVELS, index: i}),
            editor: (level = newLevel()) => scenes.go(EditorScene, {level})
        };
    }
})();

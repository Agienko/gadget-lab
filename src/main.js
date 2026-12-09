import './style.css'
import {gsap} from "gsap";
import {PixiPlugin} from "gsap/PixiPlugin";
import * as PIXI from 'pixi.js';
import {Application, Rectangle} from "pixi.js";
import "./view/clean-paths.js";
import {Resizer} from "./modules/resizer/resizer.js";
import {SceneManager} from "./scenes/scene-manager.js";
import {MenuScene} from "./scenes/menu-scene.js";
import {audio} from "./audio/audio.js";
import {COLORS} from "./ui/theme.js";
import {enableAutoFullscreen} from "./ui/fullscreen/fullscreen.js";
import {progress} from "./game/progress.js";
import {allowsFullscreen, restoreProfile, updateProfileHud} from "./game/profile-menu.js";
import {LOCALE, PAGE, PROFILE as P, setLocale} from "./i18n/index.js";

gsap.registerPlugin(PixiPlugin);
PixiPlugin.registerPIXI(PIXI);

export const app = new Application();

// Static page texts in the current language (index.html is written in Ukrainian).
document.documentElement.lang = LOCALE;
const pageText = key => PAGE[key] ?? P[key];
for (const el of document.querySelectorAll('[data-i18n]')) {
    // An element with markup inside (a label with its "(optional)" note) keeps it: only its own text changes.
    const own = [...el.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.data.trim());
    if (own && el.children.length) own.data = `${pageText(el.dataset.i18n)} `;
    else el.textContent = pageText(el.dataset.i18n);
}
for (const el of document.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', pageText(el.dataset.i18nLabel));
for (const el of document.querySelectorAll('[data-lang-switch]')) {
    const other = LOCALE === 'en' ? 'uk' : 'en';
    el.lang = other;
    el.addEventListener('click', () => setLocale(other));
}

for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
    window.addEventListener(type, event => {
        if (type !== 'pointerdown' || event.pointerType === 'mouse') audio.resume();
    }, {capture: true, passive: true});
}

async function initGame() {
    await app.init({
        background: COLORS.bgBottom,
        preference: 'webgl',
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        antialias: true,
        resizeTo: undefined
    });
    app.canvas.addEventListener('contextmenu', event => event.preventDefault());
    document.body.appendChild(app.canvas);
    app.stage.eventMode = 'none';
    app.stage.hitArea = new Rectangle(-10000, -10000, 20000, 20000);
    new Resizer(app);
    enableAutoFullscreen(allowsFullscreen);

    const scenes = new SceneManager(app, updateProfileHud);
    scenes.go(MenuScene, {preview: true});
    if (import.meta.env.DEV) {
        // Debug handle for the browser console, e.g. __gadget.unlockAll() or __gadget.play(3).
        const [{PlayScene}, {EditorScene, newLevel}, {LevelSelectScene}] = await Promise.all([
            import('./scenes/play-scene.js'), import('./scenes/editor-scene.js'),
            import('./scenes/level-select-scene.js')
        ]);
        window.__gadget = {
            app, scenes,
            unlockAll: (enabled = true) => {
                progress.debugUnlockAll = enabled;
                if (scenes.current instanceof LevelSelectScene) scenes.current.render();
            },
            play: i => {
                const list = progress.builtinLevels;
                if (list[i]) scenes.go(PlayScene, {level: list[i], list, index: i});
            },
            editor: (level = newLevel()) => {
                if (!progress.demo) scenes.go(EditorScene, {level});
            }
        };
    }
    return scenes;
}

const gameReady = initGame().catch(error => {
    console.error('Game initialization failed', error);
    return null;
});

void restoreProfile(gameReady);

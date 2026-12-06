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
import {progress} from "./game/progress.js";
import {
    deleteProfile, forgetProfile, getPasswordHint, getProfileDetails, getRememberedProfile,
    openProfile, PROFILE_SESSION_KEY, rememberProfile, updateProfile
} from "./game/profiles.js";
import {STORAGE_KEY} from "./constants/constants.js";

gsap.registerPlugin(PixiPlugin);
PixiPlugin.registerPIXI(PIXI);

export const app = new Application();

const profileMenu = document.querySelector('#profile-menu');
const profileHud = document.querySelector('#profile-hud');
const profileEdit = profileHud.querySelector('#profile-edit');
const profileName = profileHud.querySelector('#profile-name');
const profileAvatar = profileHud.querySelector('#profile-avatar');
const form = document.querySelector('#profile-form');
const fields = form.querySelector('fieldset');
const login = form.elements.username;
const password = form.elements.password;
const passwordField = form.querySelector('#profile-password-field');
const loginLabel = form.querySelector('#profile-login-label');
const emailField = form.querySelector('#profile-email-field');
const email = form.elements.email;
const registrationFields = form.querySelector('#profile-registration');
const showHint = form.querySelector('#profile-show-hint');
const hintResult = form.querySelector('#profile-hint-result');
const heading = form.querySelector('#profile-heading');
const submit = form.querySelector('#profile-submit');
const mode = form.querySelector('#profile-mode');
const demo = form.querySelector('#profile-demo');
const removeProfile = form.querySelector('#profile-delete');
const message = form.querySelector('#profile-error');
let profileMode = 'login';
let activeProfile;
let scenes;
let gameAssets;

for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
    window.addEventListener(type, event => {
        if (type !== 'pointerdown' || event.pointerType === 'mouse') audio.resume();
    }, {capture: true, passive: true});
}

function setMode(next) {
    profileMode = next;
    const create = next === 'register';
    const edit = next === 'edit';
    heading.textContent = edit ? 'Редагування профілю' : create ? 'Новий профіль' : 'Вхід у профіль';
    password.autocomplete = create ? 'new-password' : 'current-password';
    password.value = '';
    passwordField.hidden = edit;
    password.disabled = edit;
    form.elements.hint.value = '';
    email.value = '';
    if (create || edit) form.elements.avatar.value = '0';
    login.maxLength = create || edit ? 24 : 254;
    login.readOnly = edit;
    loginLabel.textContent = create || edit ? 'Нік' : 'Пошта або нік';
    emailField.hidden = !create && !edit;
    email.disabled = emailField.hidden;
    registrationFields.hidden = !create && !edit;
    showHint.hidden = create || edit;
    hintResult.textContent = '';
    submit.textContent = edit ? 'Зберегти зміни' : create ? 'Створити профіль' : 'Увійти';
    mode.textContent = edit ? 'Скасувати' : create ? 'Повернутися до входу' : 'Створити профіль';
    demo.hidden = create || edit;
    removeProfile.hidden = !edit;
    message.textContent = '';
}

login.addEventListener('input', () => { hintResult.textContent = ''; });
showHint.addEventListener('click', () => {
    if (!login.value.trim()) {
        hintResult.textContent = 'Спочатку введи пошту або нік.';
        login.focus();
        return;
    }
    try {
        hintResult.textContent = getPasswordHint(login.value) || 'Для цього профілю підказка відсутня.';
    } catch {
        hintResult.textContent = 'Не вдалося прочитати підказку.';
    }
});

mode.addEventListener('click', () => {
    if (profileMode === 'edit') {
        closeProfileEditor();
        return;
    }
    setMode(profileMode === 'login' ? 'register' : 'login');
    login.focus();
});

demo.addEventListener('click', async () => {
    fields.disabled = true;
    setMode('login');
    await enterGame({name: 'Демо', avatar: 0, namespace: null});
    fields.disabled = false;
});

form.addEventListener('submit', async event => {
    event.preventDefault();
    if (fields.disabled) return;
    fields.disabled = true;
    message.textContent = '';
    try {
        const details = profileMode !== 'login' ? {
            email: email.value,
            hint: form.elements.hint.value,
            avatar: Number(form.elements.avatar.value)
        } : null;

        if (profileMode === 'edit') {
            activeProfile.avatar = await updateProfile(activeProfile.namespace, details);
            closeProfileEditor();
            return;
        }

        const profile = await openProfile(login.value, password.value, details);
        login.value = login.value.trim();
        rememberProfile(profile.namespace);
        setMode('login');
        await enterGame(profile);
    } catch (error) {
        message.textContent = error instanceof DOMException
            ? 'Не вдалося записати або прочитати дані профілю в браузері.'
            : error.message;
    } finally {
        fields.disabled = false;
    }
});

profileEdit.addEventListener('click', editProfile);
profileHud.querySelector('#profile-logout').addEventListener('click', logout);
removeProfile.addEventListener('click', () => {
    if (profileMode !== 'edit' || !activeProfile || fields.disabled) return;
    if (!window.confirm(`Видалити профіль «${activeProfile.name}»? Прогрес і власні рівні цього профілю буде втрачено.`)) return;

    try {
        deleteProfile(activeProfile.namespace);
    } catch {
        message.textContent = 'Не вдалося видалити профіль.';
        return;
    }
    login.value = '';
    leaveGame();
});
window.addEventListener('storage', event => {
    if (event.storageArea !== localStorage) return;
    if (event.key === PROFILE_SESSION_KEY || event.key === null ||
        (activeProfile && event.key === activeProfile.namespace && event.newValue === null)) checkSession();
});
window.addEventListener('pageshow', event => {
    if (event.persisted) checkSession();
});

function updateProfileHud(scene = scenes?.current) {
    profileHud.hidden = !activeProfile || !profileMenu.hidden || !(scene instanceof MenuScene);
    if (profileHud.hidden) return;
    profileName.textContent = activeProfile.name;
    profileName.title = activeProfile.name;
    profileAvatar.dataset.avatar = activeProfile.avatar;
    profileEdit.disabled = progress.demo;
}

function setProfileMenuVisible(visible) {
    profileMenu.hidden = !visible;
    app.stage.eventMode = visible ? 'none' : 'static';
    updateProfileHud();
}

function closeProfileEditor() {
    setMode('login');
    setProfileMenuVisible(false);
    profileEdit.focus();
}

function editProfile() {
    setMode('edit');
    login.value = activeProfile.name;
    try {
        const details = getProfileDetails(activeProfile.namespace);
        email.value = details.email;
        form.elements.hint.value = details.hint;
        form.elements.avatar.value = String(details.avatar);
    } catch (error) {
        message.textContent = error instanceof DOMException ? 'Не вдалося прочитати профіль.' : error.message;
    }
    setProfileMenuVisible(true);
    email.focus();
}

function logout() {
    if (!progress.demo) forgetProfile(activeProfile.namespace);
    leaveGame();
}

function checkSession() {
    if (activeProfile && !progress.demo && getRememberedProfile()?.namespace !== activeProfile.namespace) leaveGame();
}

function leaveGame() {
    audio.stopMusic();
    progress.load(STORAGE_KEY);
    activeProfile = null;
    setMode('login');
    scenes.go(MenuScene, {preview: true});
    setProfileMenuVisible(true);
    login.focus();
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
    enableAutoFullscreen(event => profileMenu.hidden && !profileHud.contains(event.target));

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

async function enterGame(profile) {
    try {
        scenes = await gameReady;
        if (!scenes) throw new Error('PixiJS initialization failed');
        await (gameAssets ??= loadGameAssets());
        const current = profile.namespace === null ? profile : getRememberedProfile();
        if (current?.namespace !== profile.namespace) return;
        progress.load(profile.namespace);
        scenes.go(MenuScene);
        activeProfile = current;
        audio.apply();
        setProfileMenuVisible(false);
    } catch (error) {
        console.error('Game initialization failed', error);
        message.textContent = 'Не вдалося запустити гру. Спробуй перезавантажити сторінку.';
    }
}

async function restoreProfile() {
    const profile = getRememberedProfile();
    if (profile) {
        login.value = profile.name;
        await enterGame(profile);
    }
    form.hidden = false;
    fields.disabled = false;
}

restoreProfile();

async function loadGameAssets() {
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
}

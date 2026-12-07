import {audio} from "../audio/audio.js";
import {MenuScene} from "../scenes/menu-scene.js";
import {progress} from "./progress.js";
import {
    deleteProfile, forgetProfile, getPasswordHint, getProfileDetails, getProfileNames, getRememberedProfile,
    openProfile, PROFILE_PREFIX, PROFILE_SESSION_KEY, rememberProfile, updateProfile
} from "./profiles.js";
import {STORAGE_KEY} from "../constants/constants.js";
import {LOCALE, PROFILE as P} from "../i18n/index.js";

const profileMenu = document.querySelector('#profile-menu');
const profileHud = document.querySelector('#profile-hud');
const profileEdit = profileHud.querySelector('#profile-edit');
const profileName = profileHud.querySelector('#profile-name');
const profileAvatar = profileHud.querySelector('#profile-avatar');
const form = document.querySelector('#profile-form');
const fields = form.querySelector('fieldset');
const login = form.elements.username;
const player = form.elements.player;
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
let gameReady;

function updateLoginField() {
    const names = profileMode === 'login' ? getProfileNames().sort((a, b) => a.localeCompare(b, LOCALE)) : [];
    const usePlayerList = names.length > 0;
    if (usePlayerList) {
        const selected = player.value;
        const placeholder = new Option(P.choosePlayer, '');
        placeholder.disabled = true;
        player.replaceChildren(placeholder, ...names.map(name => new Option(name, name)));
        player.value = names.includes(selected) ? selected : '';
    } else {
        player.replaceChildren();
        if (profileMode === 'login' && !player.hidden) login.value = '';
    }
    player.hidden = player.disabled = !usePlayerList;
    login.hidden = login.disabled = usePlayerList;
    loginLabel.htmlFor = usePlayerList ? player.id : login.id;
    loginLabel.textContent = usePlayerList ? P.player : profileMode === 'login' ? P.login : P.nick;
}

function setMode(next) {
    profileMode = next;
    const create = next === 'register';
    const edit = next === 'edit';
    heading.textContent = edit ? P.headingEdit : create ? P.headingCreate : P.headingLogin;
    password.autocomplete = create ? 'new-password' : 'current-password';
    password.value = '';
    passwordField.hidden = edit;
    password.disabled = edit;
    form.elements.hint.value = '';
    email.value = '';
    if (create || edit) form.elements.avatar.value = '0';
    login.maxLength = create || edit ? 24 : 254;
    login.readOnly = edit;
    updateLoginField();
    emailField.hidden = !create && !edit;
    email.disabled = emailField.hidden;
    registrationFields.hidden = !create && !edit;
    showHint.hidden = create || edit;
    hintResult.textContent = '';
    submit.textContent = edit ? P.saveChanges : create ? P.create : P.enter;
    mode.textContent = edit ? P.cancel : create ? P.backToLogin : P.create;
    demo.hidden = create || edit;
    removeProfile.hidden = !edit;
    message.textContent = '';
}

login.addEventListener('input', () => { hintResult.textContent = ''; });
player.addEventListener('change', () => {
    password.value = '';
    hintResult.textContent = '';
    message.textContent = '';
});
showHint.addEventListener('click', () => {
    const field = player.hidden ? login : player;
    if (!field.value.trim()) {
        hintResult.textContent = player.hidden ? P.hintNeedsLogin : P.choosePlayer;
        field.focus();
        return;
    }
    try {
        hintResult.textContent = getPasswordHint(field.value) || P.hintNone;
    } catch {
        hintResult.textContent = P.hintFailed;
    }
});

mode.addEventListener('click', () => {
    if (profileMode === 'edit') {
        closeProfileEditor();
        return;
    }
    setMode(profileMode === 'login' ? 'register' : 'login');
    (player.hidden ? login : player).focus();
});

demo.addEventListener('click', async () => {
    fields.disabled = true;
    setMode('login');
    await enterGame({name: P.demoName, avatar: 0, namespace: null});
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

        const profile = await openProfile(player.hidden ? login.value : player.value, password.value, details);
        login.value = '';
        rememberProfile(profile.namespace);
        setMode('login');
        player.value = profile.name;
        await enterGame(profile);
    } catch (error) {
        message.textContent = error instanceof DOMException
            ? P.storageFailed
            : error.message;
    } finally {
        fields.disabled = false;
    }
});

profileEdit.addEventListener('click', editProfile);
profileHud.querySelector('#profile-logout').addEventListener('click', logout);
removeProfile.addEventListener('click', () => {
    if (profileMode !== 'edit' || !activeProfile || fields.disabled) return;
    if (!window.confirm(P.confirmDelete(activeProfile.name))) return;

    try {
        deleteProfile(activeProfile.namespace);
    } catch {
        message.textContent = P.deleteFailed;
        return;
    }
    login.value = '';
    leaveGame();
});
window.addEventListener('storage', event => {
    if (event.storageArea !== localStorage) return;
    if (event.key === PROFILE_SESSION_KEY || event.key === null ||
        (activeProfile && event.key === activeProfile.namespace && event.newValue === null)) checkSession();
    if (profileMode === 'login' && !profileMenu.hidden &&
        (event.key === null || event.key?.startsWith(PROFILE_PREFIX))) {
        const selected = player.value;
        updateLoginField();
        if (selected !== player.value || player.hidden) {
            password.value = '';
            hintResult.textContent = '';
            message.textContent = '';
        }
    }
});
window.addEventListener('pageshow', event => {
    if (event.persisted) checkSession();
});

export function updateProfileHud(scene = scenes?.current) {
    profileHud.hidden = !activeProfile || !profileMenu.hidden || !(scene instanceof MenuScene);
    if (profileHud.hidden) return;
    profileName.textContent = activeProfile.name;
    profileName.title = activeProfile.name;
    profileAvatar.dataset.avatar = activeProfile.avatar;
    profileEdit.disabled = progress.demo;
}

export function allowsFullscreen(event) {
    return profileMenu.hidden && !profileHud.contains(event.target);
}

function setProfileMenuVisible(visible) {
    profileMenu.hidden = !visible;
    scenes.app.stage.eventMode = visible ? 'none' : 'static';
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
        message.textContent = error instanceof DOMException ? P.readFailed : error.message;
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
    (player.hidden ? login : player).focus();
}

async function enterGame(profile) {
    try {
        scenes = await gameReady;
        if (!scenes) throw new Error('PixiJS initialization failed');
        await audio.init();
        const current = profile.namespace === null ? profile : getRememberedProfile();
        if (current?.namespace !== profile.namespace) return;
        progress.load(profile.namespace);
        scenes.go(MenuScene);
        activeProfile = current;
        audio.apply();
        setProfileMenuVisible(false);
    } catch (error) {
        console.error('Game initialization failed', error);
        message.textContent = P.startFailed;
    }
}

export async function restoreProfile(ready) {
    gameReady = ready;
    updateLoginField();
    const profile = getRememberedProfile();
    if (profile) {
        (player.hidden ? login : player).value = profile.name;
        await enterGame(profile);
    }
    form.hidden = false;
    fields.disabled = false;
}

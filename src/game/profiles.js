import {STORAGE_KEY} from "../constants/constants.js";

const PROFILE_PREFIX = `${STORAGE_KEY}:profile:`;
const LEGACY_PROGRESS_IMPORTED_KEY = `${STORAGE_KEY}:legacy-progress-imported`;
export const PROFILE_SESSION_KEY = `${STORAGE_KEY}:session`;
const normalizeLogin = login => login.trim().normalize('NFC').toLowerCase();

export function getRememberedProfile() {
    try {
        const namespace = localStorage.getItem(PROFILE_SESSION_KEY);
        if (!namespace?.startsWith(PROFILE_PREFIX)) return null;
        const {name, avatar = 0, hash} = getStoredProfile(namespace);
        return typeof name === 'string' && typeof hash === 'string' ? {name, avatar, namespace} : null;
    } catch {
        return null;
    }
}

export function rememberProfile(namespace) {
    localStorage.setItem(PROFILE_SESSION_KEY, namespace);
}

export function forgetProfile(namespace) {
    if (localStorage.getItem(PROFILE_SESSION_KEY) === namespace) localStorage.removeItem(PROFILE_SESSION_KEY);
}

export function deleteProfile(namespace) {
    if (!namespace.startsWith(PROFILE_PREFIX)) throw new Error('Профіль не знайдено.');
    if (localStorage.getItem(STORAGE_KEY) !== null) localStorage.setItem(LEGACY_PROGRESS_IMPORTED_KEY, '1');
    localStorage.removeItem(namespace);
    forgetProfile(namespace);
}

function findProfile(login) {
    const key = normalizeLogin(login);
    const namespace = PROFILE_PREFIX + key;
    const profile = JSON.parse(localStorage.getItem(namespace));
    if (profile) return {profile, namespace};
    if (!key.includes('@')) return null;

    for (let i = 0; i < localStorage.length; i++) {
        const namespace = localStorage.key(i);
        if (!namespace?.startsWith(PROFILE_PREFIX)) continue;
        const profile = JSON.parse(localStorage.getItem(namespace));
        if (profile?.email === key) return {profile, namespace};
    }
    return null;
}

export function getPasswordHint(login) {
    return findProfile(login)?.profile.hint ?? '';
}

function getStoredProfile(namespace) {
    const profile = JSON.parse(localStorage.getItem(namespace));
    if (!profile) throw new Error('Профіль не знайдено.');
    return profile;
}

export function getProfileDetails(namespace) {
    const {email = '', hint = '', avatar = 0} = getStoredProfile(namespace);
    return {email, hint, avatar};
}

function validateProfileDetails(details, emailRequired) {
    const email = normalizeLogin(details.email);
    if ((emailRequired || email) && (email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email))) {
        throw new Error('Введи коректну адресу пошти.');
    }
    const hint = details.hint.trim();
    if (hint.length > 100) throw new Error('Підказка може містити до 100 символів.');
    return {email, hint, avatar: details.avatar};
}

async function hashPassword(password, salt) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({
        name: 'PBKDF2', salt: Uint8Array.from(salt), iterations: 600_000, hash: 'SHA-256'
    }, key, 256);
    return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

export async function updateProfile(namespace, details) {
    const {email, hint, avatar} = validateProfileDetails(details, false);
    const profile = getStoredProfile(namespace);
    if (hint && hint !== profile.hint && await hashPassword(hint, profile.salt) === profile.hash) {
        throw new Error('Придумай підказку, яка відрізняється від пароля.');
    }
    const owner = email && findProfile(email);
    if (owner && owner.namespace !== namespace) throw new Error('Цю пошту вже використано.');

    const current = getStoredProfile(namespace);
    localStorage.setItem(namespace, JSON.stringify({...current, email, hint, avatar}));
    return avatar;
}

export async function openProfile(login, password, registration) {
    if (!globalThis.crypto?.subtle) {
        throw new Error('Відкрий гру через HTTPS або localhost, щоб увійти в профіль.');
    }
    login = login.trim().normalize('NFC');
    if (!login || login.length > 254) throw new Error('Введи пошту або нік.');
    if (!password || password.length > 128) throw new Error('Введи пароль довжиною до 128 символів.');

    if (!registration) {
        const match = findProfile(login);
        if (!match || await hashPassword(password, match.profile.salt) !== match.profile.hash) {
            throw new Error('Неправильний логін або пароль.');
        }
        const {profile, namespace} = match;
        return {name: profile.name, avatar: profile.avatar ?? 0, namespace};
    }

    if (login.length > 24) throw new Error('Введи нік довжиною до 24 символів.');

    const {email, hint, avatar} = validateProfileDetails(registration, true);
    if (hint && hint.toLowerCase() === password.toLowerCase()) {
        throw new Error('Придумай підказку, яка відрізняється від пароля.');
    }

    const checkAvailability = () => {
        if (findProfile(login)) throw new Error('Цей нік уже зайнятий.');
        if (findProfile(email)) throw new Error('Цю пошту вже використано.');
    };
    checkAvailability();
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
    const hash = await hashPassword(password, salt);
    checkAvailability();

    let firstProfile = true;
    for (let i = 0; i < localStorage.length; i++) {
        if (localStorage.key(i)?.startsWith(PROFILE_PREFIX)) {
            firstProfile = false;
            break;
        }
    }
    let data;
    if (firstProfile && !localStorage.getItem(LEGACY_PROGRESS_IMPORTED_KEY)) {
        try {
            data = JSON.parse(localStorage.getItem(STORAGE_KEY))?.data;
        } catch {
            console.warn('Could not read previous Gadget Lab progress');
        }
    }
    const namespace = PROFILE_PREFIX + normalizeLogin(login);
    localStorage.setItem(namespace, JSON.stringify({name: login, email, hint, avatar, salt, hash, data}));
    return {name: login, avatar, namespace};
}

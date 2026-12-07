import {STORAGE_KEY} from "../constants/constants.js";
import {PROFILE as P} from "../i18n/index.js";

export const PROFILE_PREFIX = `${STORAGE_KEY}:profile:`;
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
    if (!namespace.startsWith(PROFILE_PREFIX)) throw new Error(P.notFound);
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

export function getProfileNames() {
    const names = [];
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const namespace = localStorage.key(i);
            if (!namespace?.startsWith(PROFILE_PREFIX)) continue;
            try {
                const {name, hash} = getStoredProfile(namespace);
                if (typeof name === 'string' && name.trim() && typeof hash === 'string') names.push(name);
            } catch {
                continue;
            }
        }
    } catch {
        return [];
    }
    return names;
}

function getStoredProfile(namespace) {
    const profile = JSON.parse(localStorage.getItem(namespace));
    if (!profile) throw new Error(P.notFound);
    return profile;
}

export function getProfileDetails(namespace) {
    const {email = '', hint = '', avatar = 0} = getStoredProfile(namespace);
    return {email, hint, avatar};
}

function validateProfileDetails(details) {
    const email = normalizeLogin(details.email ?? '');
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email))) {
        throw new Error(P.badEmail);
    }
    const hint = (details.hint ?? '').trim();
    if (hint.length > 100) throw new Error(P.hintTooLong);
    return {email, hint, avatar: details.avatar};
}

async function hashPassword(password, salt) {
    const passwordBytes = new TextEncoder().encode(password);
    const saltBytes = Uint8Array.from(salt);
    const iterations = 600_000;
    const keyLength = 32;
    const subtle = globalThis.crypto?.subtle;
    let hash;
    if (subtle) {
        const key = await subtle.importKey('raw', passwordBytes, 'PBKDF2', false, ['deriveBits']);
        const bits = await subtle.deriveBits({
            name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256'
        }, key, keyLength * 8);
        hash = new Uint8Array(bits);
    } else {
        const [{pbkdf2Async}, {sha256}] = await Promise.all([
            import('@noble/hashes/pbkdf2.js'), import('@noble/hashes/sha2.js')
        ]);
        hash = await pbkdf2Async(sha256, passwordBytes, saltBytes, {c: iterations, dkLen: keyLength});
    }
    return btoa(String.fromCharCode(...hash));
}

export async function updateProfile(namespace, details) {
    const {email, hint, avatar} = validateProfileDetails(details);
    const profile = getStoredProfile(namespace);
    if (hint && hint !== profile.hint && await hashPassword(hint, profile.salt) === profile.hash) {
        throw new Error(P.hintIsPassword);
    }
    const owner = email && findProfile(email);
    if (owner && owner.namespace !== namespace) throw new Error(P.emailTaken);

    const current = getStoredProfile(namespace);
    localStorage.setItem(namespace, JSON.stringify({...current, email, hint, avatar}));
    return avatar;
}

export async function openProfile(login, password, registration) {
    login = login.trim().normalize('NFC');
    if (!login || login.length > 254) throw new Error(P.needLogin);
    if (!password || password.length > 128) throw new Error(P.passwordTooLong);

    if (!registration) {
        const match = findProfile(login);
        if (!match || await hashPassword(password, match.profile.salt) !== match.profile.hash) {
            throw new Error(P.wrongLogin);
        }
        const {profile, namespace} = match;
        return {name: profile.name, avatar: profile.avatar ?? 0, namespace};
    }

    if (login.length > 24) throw new Error(P.nickTooLong);

    const {email, hint, avatar} = validateProfileDetails(registration);
    if (hint && hint.toLowerCase() === password.toLowerCase()) {
        throw new Error(P.hintIsPassword);
    }

    const checkAvailability = () => {
        if (findProfile(login)) throw new Error(P.nickTaken);
        if (email && findProfile(email)) throw new Error(P.emailTaken);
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

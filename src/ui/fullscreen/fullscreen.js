import {enableIosPseudoFullscreen, needsIosPseudoFullscreen} from "./fullscreen-ios.js";

const doc = document;
const root = doc.documentElement;

const supported = () => !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
const current = () => doc.fullscreenElement || doc.webkitFullscreenElement || null;

let pending = false;

export async function enterFullscreen() {
    if (pending || current()) return;
    pending = true;
    try {
        if (root.requestFullscreen) await root.requestFullscreen({navigationUI: 'hide'});
        else await root.webkitRequestFullscreen?.();
        await screen.orientation?.lock?.('landscape').catch(() => {});
    } catch (e) {
        console.warn('Fullscreen request failed', e);
    } finally {
        pending = false;
    }
}

/**
 * Fullscreen on touch devices: any tap while not in fullscreen turns it on
 * (Android Chrome/Firefox/Samsung, iPadOS Safari). If the player leaves it with
 * a system gesture, the next tap brings it back. iPhone Safari has no element
 * Fullscreen API, so there we fall back to the swipe-up pseudo fullscreen
 * (see fullscreen-ios.js). Desktop is left alone.
 */
export function enableAutoFullscreen(shouldEnterFullscreen) {
    if (!supported()) {
        if (needsIosPseudoFullscreen()) enableIosPseudoFullscreen();
        return;
    }
    const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    if (!touch) return;

    const onTap = event => {
        if (shouldEnterFullscreen(event)) void enterFullscreen();
    };
    // touchend and click are real user activations, so requestFullscreen is allowed from them.
    doc.addEventListener('touchend', onTap, {capture: true, passive: true});
    doc.addEventListener('click', onTap, {capture: true});
}

import {enableIosPseudoFullscreen, needsIosPseudoFullscreen} from "./fullscreen-ios.js";

const doc = document;
const root = doc.documentElement;

const supported = () => !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
const current = () => doc.fullscreenElement || doc.webkitFullscreenElement || null;

function enter() {
    if (root.requestFullscreen) return root.requestFullscreen({navigationUI: 'hide'});
    if (root.webkitRequestFullscreen) return root.webkitRequestFullscreen();
    return Promise.resolve();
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

    let pending = false;
    const onTap = event => {
        if (!shouldEnterFullscreen(event) || pending || current()) return;
        pending = true;
        Promise.resolve(enter())
            .catch(e => console.warn('Fullscreen request failed', e))
            .finally(() => (pending = false));
    };
    // touchend and click are real user activations, so requestFullscreen is allowed from them.
    doc.addEventListener('touchend', onTap, {capture: true, passive: true});
    doc.addEventListener('click', onTap, {capture: true});
}

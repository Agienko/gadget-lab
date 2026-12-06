import "./fullscreen.css";
import {PAGE, UI} from "../../i18n/index.js";

/**
 * Pseudo fullscreen for iPhone (same approach as the Game Runner / 3d-slot-2).
 *
 * iPhone Safari has no element Fullscreen API, but it hides its bars when the
 * page is scrolled up. So we:
 *  1. make the document tall with a transparent `.fs-scrollup` layer, so there is
 *     something to scroll;
 *  2. show the `.fs-notify` hint (a phone with a finger pulling along an arrow);
 *  3. on `resize` compare the visible height with the screen height: if the bars
 *     take less than the threshold we are "in fullscreen", so hide the layers and
 *     keep the scroll at (0, 1) so the bars stay hidden;
 *  4. if the bars come back (tap at the bottom, rotation), show the hint again.
 *
 * When the phone is held in portrait the game stage is rotated 90° (see Resizer),
 * so the hint card is rotated the same way: the player reads it with the device
 * on its side and the finger moves towards the device top, which is still
 * "up" for Safari.
 */

// Share of the screen Safari bars may take while we still call it fullscreen.
// Values from the runner; keyed by screen.height (CSS px, orientation-independent).
const THRESHOLDS = {
    default: {portrait: 0.15, landscape: 0.11},
    byScreenHeight: {
        926: {portrait: 0.14, landscape: 0.11} // iPhone 14 Plus, 13 Pro Max, 12 Pro Max
    }
};

const HINT = `
  <div class="fs-card">
    <div class="fs-gear fs-gear-a" aria-hidden="true"></div>
    <div class="fs-gear fs-gear-b" aria-hidden="true"></div>
    <div class="fs-phone" aria-hidden="true">
      <div class="fs-arrow"></div>
      <div class="fs-dots"><i></i><i></i><i></i><i></i></div>
      <div class="fs-hand"></div>
    </div>
    <div class="fs-title">${UI.swipeTitle}</div>
    <div class="fs-sub">${UI.swipeSub}</div>
    <button type="button" class="fs-close" aria-label="${PAGE.close}">✕</button>
  </div>`;

/** iPhone/iPod in regular Safari/Chrome (not in an iframe, not a home-screen app). */
export function needsIosPseudoFullscreen() {
    const ua = navigator.userAgent;
    if (!/iPhone|iPod/.test(ua)) return false;
    if (navigator.standalone) return false; // launched from the home screen: no bars anyway
    try {
        if (window.self !== window.top) return false; // inside an iframe the host scrolls, not us
    } catch {
        return false;
    }
    return true;
}

const isPortrait = () => matchMedia('(orientation: portrait)').matches;

/** True when Safari bars take less than the threshold (we are "in fullscreen"). */
function detectFullscreen() {
    const portrait = isPortrait();
    // On iOS screen.width/height do not change on rotation: height is always the long side.
    const full = portrait ? screen.height : screen.width;
    const bars = full - window.innerHeight;
    const cfg = THRESHOLDS.byScreenHeight[screen.height] ?? THRESHOLDS.default;
    return bars / full < cfg[portrait ? 'portrait' : 'landscape'];
}

export function enableIosPseudoFullscreen() {
    const html = document.documentElement;
    const body = document.body;
    const isChromeIOS = /CriOS/.test(navigator.userAgent);

    html.classList.add('fs-emulate');
    body.classList.add('fs-emulate');

    const scrollUp = document.createElement('div');
    scrollUp.className = 'fs-scrollup';
    body.appendChild(scrollUp);

    const notify = document.createElement('div');
    notify.className = 'fs-notify';
    notify.innerHTML = HINT;
    body.appendChild(notify);
    const closeBtn = notify.querySelector('.fs-close');

    let settleTimer = 0;
    let isFullscreen = null;

    // Any scroll attempt while "in fullscreen" snaps back to 1px, so the bars stay hidden.
    const onScroll = () => {
        if (!isChromeIOS) {
            window.scrollTo(0, 1);
        } else {
            // Chrome on iOS jitters if we scroll during momentum: wait for it to settle.
            clearTimeout(settleTimer);
            settleTimer = setTimeout(() => window.scrollTo(0, 1), 100);
        }
    };

    const lockScroll = () => {
        body.style.touchAction = 'none';
        window.scrollTo(0, 1);
        window.addEventListener('scroll', onScroll, {passive: true});
    };

    const unlockScroll = () => {
        clearTimeout(settleTimer);
        body.style.touchAction = 'pan-y';
        window.removeEventListener('scroll', onScroll);
    };

    const setHidden = hidden => {
        notify.classList.toggle('fs-touched', hidden);
        scrollUp.classList.toggle('fs-touched', hidden);
    };

    const update = () => {
        const next = detectFullscreen();
        if (next === isFullscreen) return;
        isFullscreen = next;
        if (next) lockScroll();
        else unlockScroll();
        setHidden(next);
    };

    window.addEventListener('resize', update);
    update();

    // The player said no to fullscreen: do not show the hint again this session.
    closeBtn.addEventListener('click', () => {
        window.removeEventListener('resize', update);
        lockScroll();
        setHidden(true);
    });
}

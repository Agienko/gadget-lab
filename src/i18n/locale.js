// The game's language. It is chosen once per page load: switching saves the choice and reloads,
// so every text (also the ones built at module load) comes from one locale.
export const LOCALES = ['uk', 'en'];
const KEY = 'gadget-lab-lang';

const saved = () => {
    try {
        return globalThis.localStorage?.getItem(KEY);
    } catch {
        return null;
    }
};

/** 'uk' (default) or 'en'. */
export const LOCALE = LOCALES.includes(saved()) ? saved() : 'uk';

export function setLocale(locale) {
    if (!LOCALES.includes(locale) || locale === LOCALE) return;
    try {
        localStorage.setItem(KEY, locale);
    } catch {
        return;
    }
    location.reload();
}

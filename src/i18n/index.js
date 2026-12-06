// All game texts in the current language (see locale.js). Import texts from here, not from uk.js / en.js.
import * as uk from './uk.js';
import * as en from './en.js';
import {RULES as RULES_UK} from './rules-uk.js';
import {RULES as RULES_EN} from './rules-en.js';
import LEVELS_EN from './levels-en.json';
import {LOCALE} from './locale.js';

export {LOCALE, setLocale} from './locale.js';

const T = LOCALE === 'en' ? en : uk;

export const {
    PART_NAMES, PIPE_COLOR_NAMES, ACCEPT_NAMES, ATTACH_HINTS, CATEGORY_NAMES, PART_OPTIONS, SIZE_LABELS,
    EDITOR, PAGE, PROFILE, UI, VALIDATE, paletteLabel, optionLabel
} = T;

export const RULES = LOCALE === 'en' ? RULES_EN : RULES_UK;

/** Translations of the built-in levels' texts, by level id; the level JSON itself is Ukrainian. */
const LEVEL_TEXTS = LOCALE === 'en' ? LEVELS_EN : {};

/**
 * A text of a level (name, goal, intro or hint) in the current language. Only built-in levels
 * are translated (the player's own levels keep the words they were written with).
 */
export const levelText = (level, key, builtin = true) =>
    (builtin && LEVEL_TEXTS[level.id]?.[key]) || level[key];

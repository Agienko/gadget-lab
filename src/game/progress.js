import {Storage} from "../modules/storage/storage.js";
import {STORAGE_KEY} from "../constants/constants.js";
import {BUILTIN_LEVELS} from "../levels/index.js";

const DEMO_LEVELS = BUILTIN_LEVELS.slice(0, 3);

/**
 * Built-in level ids used to carry the file's number ("01a-serpentine"); now they are just the name
 * ("serpentine"), so inserting a level no longer changes them. Moves old progress keys over.
 */
const migrateIds = (map, ids) => {
    for (const key of Object.keys(map)) {
        const id = key.replace(/^\d+[a-z]?-/, '');
        if (id === key || !ids.has(id)) continue;
        map[id] = typeof map[key] === 'number' ? Math.max(map[id] ?? 0, map[key]) : (map[id] || map[key]);
        delete map[key];
    }
};

/** Player progress, settings and the player's own levels (localStorage). */
class Progress {
    constructor() {
        this.debugUnlockAll = false;
        this.load(STORAGE_KEY);
    }

    load(namespace) {
        this.namespace = namespace;
        this.data = {
            stars: {},
            custom: [],
            settings: {sound: true, music: true},
            seenIntro: {},
            ...(this.demo ? {} : new Storage(namespace).get('data'))
        };
        if (this.demo) return;
        const ids = new Set(BUILTIN_LEVELS.map(l => l.id));
        migrateIds(this.data.stars, ids);
        migrateIds(this.data.seenIntro, ids);
    }

    #save() {
        if (this.demo) return;
        const store = new Storage(this.namespace);
        if (this.namespace !== STORAGE_KEY && !store.get('hash')) return;
        store.set('data', this.data);
        store.save();
    }

    stars(levelId) {
        return this.data.stars[levelId] ?? 0;
    }

    complete(levelId, stars) {
        this.data.stars[levelId] = Math.max(this.stars(levelId), stars);
        this.#save();
    }

    isUnlocked(levels, index) {
        if (this.demo) return DEMO_LEVELS.includes(levels[index]);
        // A level already passed stays open even if new levels were inserted before it.
        return this.debugUnlockAll || index === 0 || this.stars(levels[index].id) > 0 || this.stars(levels[index - 1].id) > 0;
    }

    get demo() {
        return this.namespace === null;
    }

    get builtinLevels() {
        return this.demo ? DEMO_LEVELS : BUILTIN_LEVELS;
    }

    get settings() {
        return this.data.settings;
    }

    setSetting(key, value) {
        this.data.settings[key] = value;
        this.#save();
    }

    introSeen(levelId) {
        return !!this.data.seenIntro[levelId];
    }

    markIntroSeen(levelId) {
        this.data.seenIntro[levelId] = true;
        this.#save();
    }

    get customLevels() {
        return this.data.custom;
    }

    saveCustom(level) {
        const copy = structuredClone(level);
        const i = this.data.custom.findIndex(l => l.id === copy.id);
        if (i >= 0) this.data.custom[i] = copy;
        else this.data.custom.push(copy);
        this.#save();
    }

    deleteCustom(id) {
        this.data.custom = this.data.custom.filter(l => l.id !== id);
        delete this.data.stars[id];
        this.#save();
    }
}

export const progress = new Progress();

import {Storage} from "../modules/storage/storage.js";
import {STORAGE_KEY} from "../constants/constants.js";

/** Player progress, settings and the player's own levels (localStorage). */
class Progress {
    constructor() {
        this.store = new Storage(STORAGE_KEY);
        this.data = {
            stars: {},
            custom: [],
            settings: {sound: true, music: true},
            seenIntro: {},
            ...this.store.get('data')
        };
    }

    #save() {
        this.store.set('data', this.data);
        this.store.save();
    }

    stars(levelId) {
        return this.data.stars[levelId] ?? 0;
    }

    complete(levelId, stars) {
        this.data.stars[levelId] = Math.max(this.stars(levelId), stars);
        this.#save();
    }

    isUnlocked(levels, index) {
        // A level already passed stays open even if new levels were inserted before it.
        return index === 0 || this.stars(levels[index].id) > 0 || this.stars(levels[index - 1].id) > 0;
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

export class Storage  {
    constructor(namespace) {
        this.namespace = namespace;
        this.data = {};
        this.#load();
        window.addEventListener('pagehide', () => this.#save());
    }

    set(key, value) {
        this.data[key] = value;
    }
    get(key) {
        return this.data[key];
    }
    #save() {
        try {
            localStorage.setItem(this.namespace, JSON.stringify(this.data));
        } catch {
            console.warn('Can\'t save storage');
        }
    }
    #load() {
        try {
            this.data = JSON.parse(localStorage.getItem(this.namespace)) ?? {};
        } catch {
            console.warn(`Can't load storage from namespace: ${this.namespace}`);
        }
    }
    clear() {
        this.data = {};
    }
}
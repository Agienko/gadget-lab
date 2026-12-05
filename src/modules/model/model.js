
const isFunc = el => el instanceof Function;
const isTrueObj = el => typeof el === 'object' && el !== null && !Array.isArray(el);

export class Model {
    constructor(map) {
        return this.#createModel(map);
    }
    #createModel(object) {
        const modelObj = Object.create(null);

        for (const key in object) {
            const value = object[key];
            modelObj[key] = isTrueObj(value) ? this.#createModel(value) : this.#createModelElement(value);
        }
        return modelObj;
    }

    #createModelElement(initialValue) {
        let value = initialValue;

        const callbacks = new Set();

        const fn = newValue => {
            if (newValue !== undefined && value !== newValue) {
                value = newValue;
                callbacks.forEach(cb => cb(value));
            }
            return value;
        };

        fn.on = callback => {
            if (!isFunc(callback)) return;
            callbacks.add(callback);
        };
        fn.follow = callback => {
            if (!isFunc(callback)) return;
            callbacks.add(callback);
            callback(value);
        };
        fn.off = callback => callbacks.delete(callback);
        fn.unfollow = fn.off;

        return fn;
    }
}

export const randomInteger = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
export const randomFloat = (min, max) => Math.random() * (max - min) + min;
export const randomFromArr = array => array[Math.floor(Math.random() * array.length)];
export const randomBool = (probability = 0.5) => Math.random() < probability;
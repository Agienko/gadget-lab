// Built-in levels: every JSON file in this folder, ordered by file name.
// To add a level, export it from the in-game editor and drop the file here.
const modules = import.meta.glob('./*.json', {eager: true, import: 'default'});

export const BUILTIN_LEVELS = Object.keys(modules).sort().map(key => modules[key]);

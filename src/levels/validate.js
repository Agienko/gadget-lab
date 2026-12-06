import {getPart, PARTS} from "../sim/parts.js";
import {insideWorld} from "../sim/placement.js";
import {isLinked, linkFits, linkGeometry} from "../sim/links.js";

const LINK_NAMES = {wire: 'Дріт', fuse: 'Шнур', belt: 'Ремінь', rope: 'Мотузка'};

const linkError = (part, specs) => {
    const name = LINK_NAMES[part.type] ?? 'З’єднання';
    const geometry = linkGeometry(part, specs);
    if (!geometry) return `${name} ${part.id} має некоректні точки кріплення`;
    if (!linkFits({...part, ...geometry})) return `${name} ${part.id} не дістає до точок кріплення`;
    return null;
};

/** Points that hold more than one part of an exclusive link type (two wires on one contact): ['bat#0', ...]. */
export const crowdedPoints = specs => {
    const seen = new Set(), crowded = new Set();
    for (const s of specs) {
        const link = PARTS[s.type] && getPart(s.type).link;
        if (!link?.exclusive) continue;
        for (const [id, key] of [[s.from, link.keys[0]], [s.to, link.keys[1]]]) {
            const point = `${s.type}:${id}#${s[key] ?? 0}`;
            if (seen.has(point)) crowded.add(point.split(':')[1]);
            seen.add(point);
        }
    }
    return [...crowded];
};

/** Returns a list of problems (empty when the level is fine). */
export const validateLevel = level => {
    const errors = [];
    if (!level || typeof level !== 'object') return ['Файл не схожий на рівень'];
    if (!level.id) errors.push('Немає id');
    if (!level.name) errors.push('Немає назви');
    if (!Array.isArray(level.parts)) return [...errors, 'Немає списку деталей'];
    const ids = new Set();
    const known = level.parts.filter(part => PARTS[part.type]);
    for (const part of level.parts) {
        if (!PARTS[part.type]) errors.push(`Невідома деталь: ${part.type}`);
        else if (isLinked(part)) {
            const error = linkError(part, known);
            if (error) errors.push(error);
        } else if (!insideWorld(part)) errors.push(`Деталь ${part.id} за межами поля`);
        if (!part.id) errors.push(`Деталь без id: ${part.type}`);
        if (ids.has(part.id)) errors.push(`Повторюється id: ${part.id}`);
        ids.add(part.id);
    }
    for (const point of crowdedPoints(level.parts)) errors.push(`На контакті ${point} більше одного дроту`);
    if (Array.isArray(level.solution)) {
        const solution = level.solution.map((part, i) => ({id: `sol${i}`, ...part})).filter(part => PARTS[part.type]);
        const all = [...known, ...solution];
        for (const part of solution.filter(isLinked)) {
            const error = linkError(part, all);
            if (error) errors.push(`Розв’язок — ${error}`);
        }
    }
    for (const item of level.inventory ?? []) {
        if (!PARTS[item.type]) errors.push(`Невідома деталь в інвентарі: ${item.type}`);
        if (!(item.count > 0)) errors.push(`Кількість має бути більшою за 0: ${item.type}`);
    }
    // A basket is always a goal; a part with a goal param (lamp, bulb, button) only when it is set.
    const hasGoal = level.parts.some(p => PARTS[p.type]?.tags.includes('goal') || (p.params?.goal && 'goal' in (PARTS[p.type]?.defaults ?? {})));
    if (!hasGoal) errors.push('Немає цілі (кошик, лампа, лампочка або кнопка-ціль)');
    return errors;
};

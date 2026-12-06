import {PARTS} from "../sim/parts.js";
import {insideWorld} from "../sim/placement.js";
import {isLinked, resolveLinks} from "../sim/links.js";
import {getPart} from "../sim/parts.js";

const LINK_NAMES = {wire: 'Дріт', fuse: 'Шнур', belt: 'Ремінь'};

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
    for (const part of level.parts) {
        if (PARTS[part.type] && isLinked(part) && !(level.parts.some(p => p.id === part.from) && level.parts.some(p => p.id === part.to))) {
            errors.push(`${LINK_NAMES[part.type] ?? 'Ремінь'} ${part.id} не під'єднаний до деталей`);
        }
    }
    for (const point of crowdedPoints(level.parts)) errors.push(`На контакті ${point} більше одного дроту`);
    const laid = resolveLinks(level.parts);
    for (const part of laid) {
        if (!PARTS[part.type]) errors.push(`Невідома деталь: ${part.type}`);
        else if (!insideWorld(part)) errors.push(`Деталь ${part.id} за межами поля`);
        if (!part.id) errors.push(`Деталь без id: ${part.type}`);
        if (ids.has(part.id)) errors.push(`Повторюється id: ${part.id}`);
        ids.add(part.id);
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

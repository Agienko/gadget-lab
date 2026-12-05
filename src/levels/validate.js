import {PARTS} from "../sim/parts.js";
import {insideWorld} from "../sim/placement.js";

/** Returns a list of problems (empty when the level is fine). */
export const validateLevel = level => {
    const errors = [];
    if (!level || typeof level !== 'object') return ['Файл не схожий на рівень'];
    if (!level.id) errors.push('Немає id');
    if (!level.name) errors.push('Немає назви');
    if (!Array.isArray(level.parts)) return [...errors, 'Немає списку деталей'];
    const ids = new Set();
    for (const part of level.parts) {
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
    const hasGoal = level.parts.some(p => p.type === 'basket' || (['button', 'lamp'].includes(p.type) && p.params?.goal));
    if (!hasGoal) errors.push('Немає цілі (кошик, лампа або кнопка-ціль)');
    return errors;
};

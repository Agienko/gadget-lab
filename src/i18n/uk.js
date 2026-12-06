export const PART_NAMES = {
    ball: "М'яч",
    heavyBall: 'Важка куля',
    bouncyBall: "Стрибучий м'ячик",
    crate: 'Ящик',
    domino: 'Доміно',
    balloon: 'Повітряна кулька',
    plank: 'Дошка',
    wall: 'Стіна',
    trampoline: 'Батут',
    seesaw: 'Гойдалка',
    fan: 'Вентилятор',
    conveyor: 'Конвеєр',
    spikes: 'Шипи',
    basket: 'Кошик',
    bucket: 'Відро',
    button: 'Кнопка',
    lamp: 'Лампа',
    star: 'Зірочка',
    rope: 'Мотузка',
    hook: 'Гачок',
    scissors: 'Ножиці',
    pipe: 'Труба',
    pulley: 'Блок',
    hoist: 'Блок з мотузкою',
    spring: 'Пружина',
    ramp: 'Трамплін',
    battery: 'Батарейка',
    wire: 'Дріт',
    switch: 'Вимикач',
    pushButton: 'Електрокнопка',
    bulb: 'Лампочка',
    motor: 'Електромотор',
    magnet: 'Електромагніт',
    gear: 'Шестерня',
    belt: 'Ремінь',
    paddleWheel: 'Колесо з лопатками',
    winch: 'Лебідка',
    gate: 'Ворота',
    drawbridge: 'Підйомний міст',
    rack: 'Зубчаста рейка',
    magnetBall: 'Магнітна кулька',
    barMagnet: 'Магніт',
    rocket: 'Ракета',
    candle: 'Свічка',
    fuse: 'Бікфордів шнур',
    piezo: "П'єзокнопка",
    steamEngine: 'Паровий двигун',
    generator: 'Генератор',
    solarPanel: 'Сонячна панель'
};

export const PIPE_COLOR_NAMES = ['Синя труба', 'Зелена труба', 'Помаранчева труба', 'Фіолетова труба'];

export const ACCEPT_NAMES = {
    ball: "м'ячі",
    crate: 'ящики',
    balloon: 'кульки',
    metal: 'залізні кулі',
    any: 'будь-що'
};

/** Hints while putting a belt, a wire or a fuse cord on (board event 'attach'), by part type and step. */
export const ATTACH_HINTS = {
    belt: {
        first: 'Натисни на вал, на який надіти ремінь',
        second: 'Тепер натисни на другий вал',
        far: 'Задалеко — ремінь так не розтягнеться'
    },
    wire: {
        first: 'Натисни на мідний контакт, до якого під\'єднати дріт',
        second: 'Тепер натисни на другий контакт',
        far: 'Задалеко — дроту не вистачить',
        busy: 'Тут уже є дріт — вибери вільний контакт'
    },
    fuse: {
        first: 'Натисни на вогняну точку: гніт свічки, іскру кнопки, хвіст ракети або мотузку',
        second: 'Тепер натисни на другу вогняну точку',
        far: 'Задалеко — шнура не вистачить'
    },
    rope: {
        first: "Натисни, до чого прив'язати мотузку: кулька, ящик, м'яч, дошка або гачок",
        second: "Тепер натисни на другу точку — мотузка з'єднає їх",
        far: 'Задалеко — мотузка не дотягнеться'
    }
};

/** Editor palette categories, in order. */
export const CATEGORY_NAMES = {
    basics: 'Основи',
    mech: 'Механіка',
    electric: 'Струм',
    fire: 'Вогонь',
    goals: 'Цілі'
};

/** Palette cell label of a part variant (default: the part name). */
export const paletteLabel = (type, params = {}) => {
    if (type === 'plank' && params.len > 300) return 'Довга дошка';
    if (type === 'gear') return params.r > 50 ? 'Велика шестерня' : 'Шестерня';
    if (type === 'ramp') return params.dir === -1 ? '← Трамплін' : 'Трамплін →';
    if (type === 'drawbridge') return params.dir === -1 ? 'Міст (шарнір →)' : 'Міст (шарнір ←)';
    if (type === 'conveyor' && params.driven) return 'Конвеєр від приводу';
    if (type === 'magnetBall') return params.pole === 'S' ? 'Магнітна кулька S' : 'Магнітна кулька N';
    if (type === 'barMagnet') return params.pole === 'S' ? 'Магніт S' : 'Магніт N';
    return PART_NAMES[type];
};

/** Option labels: shared by every part that has the option. */
const COMMON_OPTIONS = {
    on: {true: 'Увімкн.', false: 'Вимкн.'},
    goal: {true: 'Ціль ✓', false: 'Не ціль'},
    link: "Зв'язок"
};

/** Labels of the editor option buttons (src/parts/<type>: editor.options), by part and value. */
export const PART_OPTIONS = {
    drawbridge: {dir: {1: 'Шарнір ←', '-1': 'Шарнір →'}},
    ramp: {dir: {1: 'Стрибок →', '-1': '← Стрибок'}},
    piezo: {side: {1: 'Іскра →', '-1': '← Іскра'}},
    spring: {touch: {true: 'Від дотику', false: 'Від кнопки'}},
    conveyor: {driven: {true: 'Від приводу', false: 'Свій мотор'}, dir: {1: 'Вправо →', '-1': '← Вліво'}},
    belt: {cross: {true: 'Навхрест ✕', false: 'Прямий'}},
    gear: {r: {40: 'Мала', 70: 'Велика'}},
    motor: {dir: {1: 'Крутить ↻', '-1': 'Крутить ↺'}},
    seesaw: {tilt: {'-1': 'Нахил ←', 0: 'Рівно', 1: 'Нахил →'}},
    hoist: {bucketSide: {none: 'Дві чашки', left: 'Відро ←', right: 'Відро →', both: 'Два відра'}},
    basket: {accept: Object.fromEntries(Object.entries(ACCEPT_NAMES).map(([k, v]) => [k, `Для: ${v}`]))},
    pipe: {color: {...PIPE_COLOR_NAMES}},
    barMagnet: {pole: {N: 'Червоний N', S: 'Синій S'}},
    magnetBall: {pole: {N: 'Червона N', S: 'Синя S'}},
    rocket: {touch: {true: 'Від дотику', false: 'Від вогню'}},
    candle: {lit: {true: 'Горить', false: 'Не горить'}},
    steamEngine: {dir: {1: 'Крутить ↻', '-1': 'Крутить ↺'}}
};

export const optionLabel = (type, key, value) => {
    const labels = PART_OPTIONS[type]?.[key] ?? COMMON_OPTIONS[key];
    if (typeof labels === 'string') return labels;
    return labels?.[String(value)] ?? String(value);
};

export const SIZE_LABELS = {len: 'Довжина', w: 'Ширина', h: 'Висота', left: 'Ліва', right: 'Права'};

/** Level editor texts. */
export const EDITOR = {
    subtitle: 'Редактор · натисни на назву, щоб змінити',
    test: 'Тест', save: 'Зберегти', export: 'Експорт', import: 'Імпорт', text: 'Текст', theme: 'Тема',
    tabParts: 'Деталі', tabInventory: 'Гравцю',
    dragHelp: 'Тягни деталь на поле',
    inventoryHelp: 'Що гравець зможе поставити',
    inventoryNone: 'Ці деталі гравцю не дають — вони стоять на рівні від початку',
    selectHelp: 'Натисни на деталь на полі, щоб змінити її',
    delete: 'Видалити',
    linkStart: 'Тепер натисни на вентилятор, конвеєр, лампу, ножиці, пружину, вимикач, свічку або ракету',
    linkChanged: "Зв'язок змінено",
    linkWrong: 'Кнопка керує лише вентилятором, конвеєром, лампою, ножицями, пружиною, вимикачем, свічкою або ракетою',
    newName: 'Мій рівень',
    newGoal: "Закинь м'яч у кошик.",
    promptName: 'Назва рівня',
    promptGoal: 'Завдання (показується вгорі)',
    promptIntro: 'Вступ (показується на початку, можна залишити порожнім)',
    promptHint: 'Підказка (кнопка «?»)',
    problems: 'Є проблеми',
    ok: 'Добре',
    saved: 'Збережено',
    savedNoSolution: "Збережено. Пройди рівень у «Тесті», щоб записати розв'язок",
    exportTip: 'Порада: пройди рівень у «Тесті» перед експортом',
    openFailed: 'Не вдалося відкрити',
    askSave: 'Зберегти рівень?',
    yes: 'Так', no: 'Ні'
};

// English texts: the same exports as uk.js.

export const PART_NAMES = {
    ball: 'Ball',
    heavyBall: 'Heavy ball',
    bouncyBall: 'Bouncy ball',
    crate: 'Crate',
    domino: 'Domino',
    balloon: 'Balloon',
    plank: 'Plank',
    wall: 'Wall',
    trampoline: 'Trampoline',
    seesaw: 'Seesaw',
    fan: 'Fan',
    conveyor: 'Conveyor',
    spikes: 'Spikes',
    basket: 'Basket',
    bucket: 'Bucket',
    button: 'Button',
    lamp: 'Lamp',
    star: 'Star',
    rope: 'Rope',
    hook: 'Hook',
    scissors: 'Scissors',
    pipe: 'Pipe',
    pulley: 'Pulley',
    hoist: 'Hoist',
    spring: 'Spring',
    ramp: 'Ramp',
    battery: 'Battery',
    wire: 'Wire',
    switch: 'Switch',
    pushButton: 'Push button',
    bulb: 'Bulb',
    motor: 'Motor',
    magnet: 'Electromagnet',
    gear: 'Gear',
    belt: 'Belt',
    paddleWheel: 'Paddle wheel',
    winch: 'Winch',
    gate: 'Gate',
    drawbridge: 'Drawbridge',
    rack: 'Rack',
    magnetBall: 'Magnet ball',
    barMagnet: 'Magnet',
    rocket: 'Rocket',
    candle: 'Candle',
    fuse: 'Fuse',
    piezo: 'Piezo button',
    steamEngine: 'Steam engine',
    generator: 'Generator',
    solarPanel: 'Solar panel'
};

export const PIPE_COLOR_NAMES = ['Blue pipe', 'Green pipe', 'Orange pipe', 'Purple pipe'];

export const ACCEPT_NAMES = {
    ball: 'balls',
    crate: 'crates',
    balloon: 'balloons',
    metal: 'iron balls',
    any: 'anything'
};

/** Hints while putting a belt, a wire or a fuse cord on (board event 'attach'), by part type and step. */
export const ATTACH_HINTS = {
    belt: {
        first: 'Tap the shaft to put the belt on',
        second: 'Now tap the second shaft',
        far: 'Too far — the belt won’t stretch that much'
    },
    wire: {
        first: 'Tap the copper contact to connect the wire to',
        second: 'Now tap the second contact',
        far: 'Too far — the wire is too short',
        busy: 'There is a wire here already — pick a free contact'
    },
    fuse: {
        first: 'Tap a fire point: a candle wick, a button spark, a rocket tail or a rope',
        second: 'Now tap the second fire point',
        far: 'Too far — the fuse is too short'
    },
    rope: {
        first: 'Tap what to tie the rope to: a balloon, crate, ball, plank or hook',
        second: 'Now tap the second point — the rope will join them',
        far: 'Too far — the rope won’t reach'
    }
};

/** Editor palette categories, in order. */
export const CATEGORY_NAMES = {
    basics: 'Basics',
    mech: 'Mechanics',
    electric: 'Power',
    fire: 'Fire',
    goals: 'Goals'
};

/** Palette cell label of a part variant (default: the part name). */
export const paletteLabel = (type, params = {}) => {
    if (type === 'plank' && params.len > 300) return 'Long plank';
    if (type === 'gear') return params.r > 50 ? 'Big gear' : 'Gear';
    if (type === 'ramp') return params.dir === -1 ? '← Ramp' : 'Ramp →';
    if (type === 'drawbridge') return params.dir === -1 ? 'Bridge (hinge →)' : 'Bridge (hinge ←)';
    if (type === 'conveyor' && params.driven) return 'Driven conveyor';
    if (type === 'magnetBall') return params.pole === 'S' ? 'Magnet ball S' : 'Magnet ball N';
    if (type === 'barMagnet') return params.pole === 'S' ? 'Magnet S' : 'Magnet N';
    return PART_NAMES[type];
};

/** Option labels: shared by every part that has the option. */
const COMMON_OPTIONS = {
    on: {true: 'On', false: 'Off'},
    goal: {true: 'Goal ✓', false: 'Not a goal'},
    link: 'Link'
};

/** Labels of the editor option buttons (src/parts/<type>: editor.options), by part and value. */
export const PART_OPTIONS = {
    drawbridge: {dir: {1: 'Hinge ←', '-1': 'Hinge →'}},
    ramp: {dir: {1: 'Jump →', '-1': '← Jump'}},
    piezo: {side: {1: 'Spark →', '-1': '← Spark'}},
    spring: {touch: {true: 'On touch', false: 'By button'}},
    conveyor: {driven: {true: 'Driven', false: 'Own motor'}, dir: {1: 'Right →', '-1': '← Left'}},
    belt: {cross: {true: 'Crossed ✕', false: 'Straight'}},
    gear: {r: {40: 'Small', 70: 'Big'}},
    motor: {dir: {1: 'Turns ↻', '-1': 'Turns ↺'}},
    seesaw: {tilt: {'-1': 'Tilt ←', 0: 'Level', 1: 'Tilt →'}},
    hoist: {bucketSide: {none: 'Two pans', left: 'Bucket ←', right: 'Bucket →', both: 'Two buckets'}},
    basket: {accept: Object.fromEntries(Object.entries(ACCEPT_NAMES).map(([k, v]) => [k, `For: ${v}`]))},
    pipe: {color: {...PIPE_COLOR_NAMES}},
    barMagnet: {pole: {N: 'Red N', S: 'Blue S'}},
    magnetBall: {pole: {N: 'Red N', S: 'Blue S'}},
    rocket: {touch: {true: 'On touch', false: 'By fire'}},
    candle: {lit: {true: 'Lit', false: 'Not lit'}},
    steamEngine: {dir: {1: 'Turns ↻', '-1': 'Turns ↺'}}
};

export const optionLabel = (type, key, value) => {
    const labels = PART_OPTIONS[type]?.[key] ?? COMMON_OPTIONS[key];
    if (typeof labels === 'string') return labels;
    return labels?.[String(value)] ?? String(value);
};

export const SIZE_LABELS = {len: 'Length', w: 'Width', h: 'Height', left: 'Left', right: 'Right'};

/** Level editor texts. */
export const EDITOR = {
    subtitle: 'Editor · tap the name to change it',
    test: 'Test', save: 'Save', export: 'Export', import: 'Import', text: 'Text', theme: 'Theme',
    tabParts: 'Parts', tabInventory: 'Player',
    dragHelp: 'Drag a part onto the board',
    inventoryHelp: 'What the player can place',
    inventoryNone: 'The player gets none of these parts — they are on the level from the start',
    selectHelp: 'Tap a part on the board to change it',
    delete: 'Delete',
    linkStart: 'Now tap a fan, conveyor, lamp, scissors, spring, switch, candle or rocket',
    linkChanged: 'Link changed',
    linkWrong: 'A button only controls a fan, conveyor, lamp, scissors, spring, switch, candle or rocket',
    newName: 'My level',
    newGoal: 'Get the ball into the basket.',
    promptName: 'Level name',
    promptGoal: 'Task (shown at the top)',
    promptIntro: 'Intro (shown at the start, can be empty)',
    promptHint: 'Hint (the «?» button)',
    problems: 'There are problems',
    ok: 'OK',
    saved: 'Saved',
    savedNoSolution: 'Saved. Beat the level in «Test» to record a solution',
    exportTip: 'Tip: beat the level in «Test» before exporting',
    openFailed: 'Could not open the file',
    askSave: 'Save the level?',
    yes: 'Yes', no: 'No'
};

/** Texts of the HTML page: the profile form and the profile bar (data-i18n / data-i18n-label in index.html). */
export const PAGE = {
    login: 'Email or nickname',
    email: 'Email',
    optional: '(optional)',
    password: 'Password',
    showHint: 'Show password hint',
    hint: 'Password hint',
    hintNote: 'The hint is shown on the sign-in screen.',
    avatar: 'Avatar',
    avatarRobot: 'Robot', avatarFox: 'Fox cub', avatarCat: 'Kitty', avatarChick: 'Chick',
    demo: 'Play the demo (3 levels)',
    deleteProfile: 'Delete profile',
    note: 'Profiles and progress are saved in this browser.',
    profile: 'Profile',
    openProfile: 'Open profile',
    logout: 'Log out',
    logoutLabel: 'Log out of the profile',
    language: 'Українська',
    languageShort: 'UA',
    languageLabel: 'Перейти на українську',
    close: 'Close'
};

/** Profile form texts set from main.js and errors from game/profiles.js. */
export const PROFILE = {
    headingEdit: 'Edit profile', headingCreate: 'New profile', headingLogin: 'Sign in',
    nick: 'Nickname', login: 'Email or nickname',
    player: 'Player', choosePlayer: 'Choose a player',
    saveChanges: 'Save changes', create: 'Create profile', enter: 'Sign in',
    cancel: 'Cancel', backToLogin: 'Back to sign in',
    hintNeedsLogin: 'Enter your email or nickname first.',
    hintNone: 'This profile has no hint.',
    hintFailed: 'Could not read the hint.',
    demoName: 'Demo',
    storageFailed: 'Could not save or read the profile data in this browser.',
    confirmDelete: name => `Delete the profile «${name}»? Its progress and own levels will be lost.`,
    deleteFailed: 'Could not delete the profile.',
    readFailed: 'Could not read the profile.',
    startFailed: 'Could not start the game. Try reloading the page.',
    notFound: 'Profile not found.',
    badEmail: 'Enter a valid email address.',
    hintTooLong: 'The hint can be up to 100 characters.',
    hintIsPassword: 'Make up a hint that is different from the password.',
    emailTaken: 'This email is already used.',
    needLogin: 'Enter your email or nickname.',
    passwordTooLong: 'Enter a password of up to 128 characters.',
    wrongLogin: 'Wrong login or password.',
    nickTooLong: 'Enter a nickname of up to 24 characters.',
    nickTaken: 'This nickname is already taken.'
};

/** Texts of the game screens. */
export const UI = {
    subtitle: 'The inventor’s lab',
    play: 'Play', myLevels: 'My levels', rules: 'Rules', sound: 'Sound', music: 'Music',
    credit: 'Build machines, start them and see what happens!',
    chooseLevel: 'Choose a level', lab: 'Laboratory',
    customHelp: 'Make your own level in the editor, test it and save it. Export gives a JSON file that can be added to the game.',
    untitled: 'Untitled', newLevel: 'New level',
    deleteLevel: 'Delete the level?', deleteLevelMessage: name => `«${name}» will be deleted forever.`,
    no: 'No', delete: 'Delete',
    letsGo: 'Let’s go!', test: 'Test', myLevel: 'My level', level: n => `Level ${n}`,
    hint: 'Hint', hintDefault: 'Try different ideas!', gotIt: 'Got it',
    parts: 'Parts', start: 'Start', stop: 'Stop',
    nothingHere: 'Nothing here — just press «Start»!',
    toEditor: 'To the editor', next: 'Next',
    ratings: ['Good!', 'Great!', 'Genius!'],
    testPassed: 'The level can be beaten. The solution is saved with the level.',
    demoDone: 'You beat all the demo levels!', sectionDone: 'You beat all the levels of this section!',
    back: 'Back', rulesTitle: 'How to play',
    rotate: 'Turn your phone sideways',
    swipeTitle: 'Swipe along the arrow', swipeSub: 'and the game goes full screen'
};

/** Level check messages (src/levels/validate.js). */
export const VALIDATE = {
    links: {wire: 'Wire', fuse: 'Fuse', belt: 'Belt', rope: 'Rope'},
    link: 'Link',
    badPoints: (name, id) => `${name} ${id} has wrong attachment points`,
    tooFar: (name, id) => `${name} ${id} does not reach its attachment points`,
    notLevel: 'This file does not look like a level',
    noId: 'No id',
    noName: 'No name',
    noParts: 'No list of parts',
    unknownPart: type => `Unknown part: ${type}`,
    outside: id => `Part ${id} is outside the board`,
    noPartId: type => `Part without id: ${type}`,
    duplicateId: id => `Repeated id: ${id}`,
    crowded: point => `More than one wire on contact ${point}`,
    solution: error => `Solution — ${error}`,
    unknownItem: type => `Unknown part in the inventory: ${type}`,
    badCount: type => `Count must be more than 0: ${type}`,
    noGoal: 'No goal (basket, lamp, bulb or goal button)'
};

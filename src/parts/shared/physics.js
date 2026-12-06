import Matter from 'matter-js';

/** Helpers shared by the physics side of parts. Runs headless too: no rendering imports here. */

export const {Bodies, Body, Constraint, Vector} = Matter;

export const rad = deg => deg * Math.PI / 180;

export const rect = (x, y, w, h, opts = {}) => Bodies.rectangle(x, y, w, h, opts);

/** Rotate static helper bodies built at local offsets around the part origin. */
export const placeStatic = (bodies, spec) => {
    const a = rad(spec.angle ?? 0);
    if (a) bodies.forEach(b => Body.rotate(b, a, {x: spec.x, y: spec.y}));
    return bodies;
};

export const dirOf = spec => {
    const a = rad(spec.angle ?? 0);
    return {x: Math.cos(a), y: Math.sin(a)};
};

export const isDynamicBody = body => !body.isStatic && !body.isSensor;

// Something that can trigger goals: dynamic and not a domino still waiting for a push.
export const isActiveBody = body => isDynamicBody(body) && !body.parent.plugin.inst?.state.frozen;

/** A round dynamic part: the three ball types differ only in radius and material. */
export const makeBall = (type, radius, options, extraTags = []) => ({
    type,
    tags: ['ball', 'dynamic', ...extraTags],
    dynamic: true,
    rotatable: false,
    defaults: {},
    size: () => ({w: radius * 2, h: radius * 2}),
    tiePoints: spec => [{x: spec.x, y: spec.y - radius}],
    create: spec => {
        const body = Bodies.circle(spec.x, spec.y, radius, {
            friction: 0.08, frictionStatic: 0.5, frictionAir: 0.002, ...options
        });
        return {body, bodies: [body]};
    }
});

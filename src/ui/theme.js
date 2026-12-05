import {Text} from "pixi.js";

export const FONT = '"Nunito", "SF Pro Rounded", "Segoe UI", system-ui, -apple-system, sans-serif';

export const COLORS = {
    bgTop: 0x3a2f86,
    bgBottom: 0x1d6fa3,
    panel: 0xffffff,
    panelEdge: 0xdfe5f2,
    ink: 0x1f2547,
    inkSoft: 0x5b6386,
    primary: 0x6c5ce7,
    primaryDark: 0x4b3fc4,
    green: 0x22c55e,
    greenDark: 0x15994a,
    red: 0xef4444,
    redDark: 0xc22d2d,
    orange: 0xf59e0b,
    orangeDark: 0xc77b06,
    blue: 0x3b82f6,
    blueDark: 0x2563eb,
    yellow: 0xfacc15,
    grey: 0x94a3b8,
    greyDark: 0x64748b,
    white: 0xffffff
};

/** Board look per level theme. */
export const THEMES = {
    lab: {top: 0xeef6ff, bottom: 0xd9eafc, grid: 0xc6dcf5, deco: 0xb3cdee},
    garden: {top: 0xf0fbea, bottom: 0xd4f0cf, grid: 0xbfe3b8, deco: 0x9fd394},
    workshop: {top: 0xfff6e9, bottom: 0xf6e2c6, grid: 0xebd2ae, deco: 0xdcbb8c},
    sky: {top: 0xe4f4ff, bottom: 0xbfe3ff, grid: 0xa9d5f7, deco: 0xffffff}
};

export const text = (value, {size = 32, color = COLORS.ink, weight = '800', align = 'center', wrap = 0, stroke} = {}) => {
    const t = new Text({
        text: value,
        style: {
            fontFamily: FONT,
            fontSize: size,
            fontWeight: weight,
            fill: color,
            align,
            wordWrap: wrap > 0,
            wordWrapWidth: wrap || 100,
            lineHeight: Math.round(size * 1.25),
            ...(stroke ? {stroke: {color: stroke, width: Math.max(4, size / 6), join: 'round'}} : {})
        },
        resolution: Math.min(window.devicePixelRatio || 1, 2) * 1.5
    });
    t.anchor.set(align === 'left' ? 0 : 0.5, 0.5);
    return t;
};

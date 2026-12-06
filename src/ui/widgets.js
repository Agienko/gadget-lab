import {Container, Graphics, Rectangle} from "pixi.js";
import {gsap} from "gsap";
import {COLORS, text} from "./theme.js";
import {audio} from "../audio/audio.js";
import {DESIGN_HEIGHT, DESIGN_WIDTH} from "../constants/constants.js";

/** Simple vector icons, drawn centred in a box of the given size. */
export const drawIcon = (g, name, s = 40, color = COLORS.white) => {
    const h = s / 2;
    const line = {width: s * 0.13, color, cap: 'round', join: 'round'};
    switch (name) {
        case 'play': g.poly([-h * 0.6, -h * 0.8, h * 0.85, 0, -h * 0.6, h * 0.8]).fill(color); break;
        case 'stop': g.roundRect(-h * 0.7, -h * 0.7, h * 1.4, h * 1.4, s * 0.1).fill(color); break;
        case 'back':
            g.moveTo(h * 0.7, 0).lineTo(-h * 0.7, 0).stroke(line);
            g.moveTo(-h * 0.1, -h * 0.65).lineTo(-h * 0.75, 0).lineTo(-h * 0.1, h * 0.65).stroke(line);
            break;
        case 'next':
            g.moveTo(-h * 0.7, 0).lineTo(h * 0.7, 0).stroke(line);
            g.moveTo(h * 0.1, -h * 0.65).lineTo(h * 0.75, 0).lineTo(h * 0.1, h * 0.65).stroke(line);
            break;
        case 'home':
            g.poly([-h * 0.8, -h * 0.05, 0, -h * 0.8, h * 0.8, -h * 0.05]).stroke(line);
            g.moveTo(-h * 0.55, -h * 0.2).lineTo(-h * 0.55, h * 0.75).lineTo(h * 0.55, h * 0.75).lineTo(h * 0.55, -h * 0.2).stroke(line);
            break;
        case 'replay':
            g.arc(0, 0, h * 0.65, -Math.PI * 0.35, Math.PI * 1.35).stroke(line);
            g.poly([h * 0.25, -h * 0.95, h * 0.85, -h * 0.55, h * 0.2, -h * 0.25]).fill(color);
            break;
        case 'trash':
            g.roundRect(-h * 0.55, -h * 0.4, h * 1.1, h * 1.2, s * 0.06).stroke(line);
            g.moveTo(-h * 0.8, -h * 0.6).lineTo(h * 0.8, -h * 0.6).stroke(line);
            g.moveTo(-h * 0.2, -h * 0.85).lineTo(h * 0.2, -h * 0.85).stroke(line);
            break;
        case 'close':
            g.moveTo(-h * 0.55, -h * 0.55).lineTo(h * 0.55, h * 0.55).stroke(line);
            g.moveTo(h * 0.55, -h * 0.55).lineTo(-h * 0.55, h * 0.55).stroke(line);
            break;
        case 'hint':
            g.arc(0, -h * 0.3, h * 0.42, Math.PI * 1.05, Math.PI * 2.4).stroke(line);
            g.moveTo(h * 0.05, h * 0.05).lineTo(0, h * 0.3).stroke(line);
            g.circle(0, h * 0.72, s * 0.08).fill(color);
            break;
        case 'sound':
        case 'mute':
            g.poly([-h * 0.8, -h * 0.3, -h * 0.4, -h * 0.3, h * 0.1, -h * 0.75, h * 0.1, h * 0.75, -h * 0.4, h * 0.3, -h * 0.8, h * 0.3]).fill(color);
            if (name === 'sound') g.arc(h * 0.2, 0, h * 0.55, -0.9, 0.9).stroke(line);
            else {
                g.moveTo(h * 0.35, -h * 0.35).lineTo(h * 0.95, h * 0.35).stroke(line);
                g.moveTo(h * 0.95, -h * 0.35).lineTo(h * 0.35, h * 0.35).stroke(line);
            }
            break;
        case 'music':
            g.moveTo(-h * 0.25, h * 0.5).lineTo(-h * 0.25, -h * 0.7).lineTo(h * 0.65, -h * 0.85).lineTo(h * 0.65, h * 0.35).stroke(line);
            g.circle(-h * 0.45, h * 0.55, h * 0.27).fill(color);
            g.circle(h * 0.45, h * 0.4, h * 0.27).fill(color);
            break;
        case 'edit':
            g.moveTo(-h * 0.6, h * 0.6).lineTo(h * 0.5, -h * 0.5).stroke({...line, width: s * 0.2});
            g.poly([-h * 0.75, h * 0.75, -h * 0.65, h * 0.35, -h * 0.35, h * 0.65]).fill(color);
            break;
        case 'plus':
            g.moveTo(-h * 0.6, 0).lineTo(h * 0.6, 0).stroke(line);
            g.moveTo(0, -h * 0.6).lineTo(0, h * 0.6).stroke(line);
            break;
        case 'minus':
            g.moveTo(-h * 0.6, 0).lineTo(h * 0.6, 0).stroke(line);
            break;
        case 'lock':
            g.arc(0, -h * 0.2, h * 0.4, Math.PI, 0).stroke(line);
            g.roundRect(-h * 0.6, -h * 0.2, h * 1.2, h * 0.95, s * 0.08).fill(color);
            break;
        case 'save':
            g.roundRect(-h * 0.75, -h * 0.75, h * 1.5, h * 1.5, s * 0.08).stroke(line);
            g.rect(-h * 0.35, -h * 0.75, h * 0.7, h * 0.5).fill(color);
            break;
        case 'export':
        case 'import': {
            const up = name === 'export';
            g.moveTo(-h * 0.75, h * 0.2).lineTo(-h * 0.75, h * 0.75).lineTo(h * 0.75, h * 0.75).lineTo(h * 0.75, h * 0.2).stroke(line);
            g.moveTo(0, h * 0.35).lineTo(0, -h * 0.8).stroke(line);
            const tip = up ? -h * 0.8 : h * 0.35;
            const d = up ? 1 : -1;
            g.moveTo(-h * 0.4, tip + d * h * 0.4).lineTo(0, tip).lineTo(h * 0.4, tip + d * h * 0.4).stroke(line);
            break;
        }
        case 'rotateL':
        case 'rotateR': {
            const sgn = name === 'rotateR' ? 1 : -1;
            g.arc(0, h * 0.1, h * 0.6, Math.PI * 1.1, Math.PI * 1.9).stroke(line);
            const tipX = sgn * h * 0.57;
            g.poly([tipX, -h * 0.65, tipX + sgn * h * 0.35, -h * 0.1, tipX - sgn * h * 0.3, -h * 0.05]).fill(color);
            break;
        }
        case 'flask':
            g.poly([-h * 0.25, -h * 0.85, h * 0.25, -h * 0.85, h * 0.25, -h * 0.2, h * 0.75, h * 0.75, -h * 0.75, h * 0.75, -h * 0.25, -h * 0.2]).stroke(line);
            g.poly([-h * 0.5, h * 0.3, h * 0.5, h * 0.3, h * 0.7, h * 0.7, -h * 0.7, h * 0.7]).fill(color);
            break;
        case 'fullscreen':
            for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
                g.moveTo(sx * h * 0.75, sy * h * 0.25).lineTo(sx * h * 0.75, sy * h * 0.75).lineTo(sx * h * 0.25, sy * h * 0.75).stroke(line);
            }
            break;
        case 'link':
            g.roundRect(-h * 0.9, -h * 0.3, h * 1.0, h * 0.6, h * 0.3).stroke(line);
            g.roundRect(-h * 0.1, -h * 0.3, h * 1.0, h * 0.6, h * 0.3).stroke(line);
            break;
        case 'palette':
            g.circle(0, 0, h * 0.8).stroke(line);
            g.circle(-h * 0.3, -h * 0.25, s * 0.08).fill(color);
            g.circle(h * 0.25, -h * 0.3, s * 0.08).fill(color);
            g.circle(h * 0.35, h * 0.2, s * 0.08).fill(color);
            break;
        case 'text':
            g.moveTo(-h * 0.7, -h * 0.7).lineTo(h * 0.7, -h * 0.7).stroke(line);
            g.moveTo(0, -h * 0.7).lineTo(0, h * 0.75).stroke(line);
            break;
    }
    return g;
};

export const starShape = (g, r, fill, stroke) => {
    const pts = [];
    for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const rr = i % 2 ? r * 0.45 : r;
        pts.push(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    return g.poly(pts).fill(fill).stroke({width: r * 0.14, color: stroke, join: 'round'});
};

/** Small toothed gear with a hole, r = outer radius (difficulty marks on level cards). */
export const gearShape = (g, r, fill, teeth = 8) => {
    const pts = [];
    const inner = r * 0.74, step = Math.PI * 2 / teeth;
    for (let i = 0; i < teeth; i++) {
        const a = i * step - Math.PI / 2;
        for (const [da, rr] of [[-0.3, inner], [-0.18, r], [0.18, r], [0.3, inner]]) {
            pts.push(Math.cos(a + da * step * 1.6) * rr, Math.sin(a + da * step * 1.6) * rr);
        }
    }
    return g.poly(pts).fill(fill).circle(0, 0, r * 0.3).cut();
};

/** Chunky rounded button with a 3D edge, icon and/or label. */
export class UIButton extends Container {
    constructor({label = '', icon, width = 200, height = 90, color = COLORS.primary, dark = COLORS.primaryDark,
                    textColor = COLORS.white, size = 34, iconSize, onTap, sound = 'click'} = {}) {
        super();
        this.opts = {width, height, color, dark, textColor, size, iconSize, label, icon};
        this.onTap = onTap;
        this.sound = sound;
        this.enabled = true;
        this.eventMode = 'static';
        this.cursor = 'pointer';
        this.face = new Container();
        this.addChild(this.face);
        this.hitArea = new Rectangle(-width / 2, -height / 2, width, height + 6);
        this.#draw();

        this.on('pointerdown', () => {
            if (!this.enabled) return;
            gsap.to(this.face, {y: 4, duration: 0.06});
            gsap.to(this.face.scale, {x: 0.97, y: 0.97, duration: 0.06});
        });
        const release = () => {
            gsap.to(this.face, {y: 0, duration: 0.15});
            gsap.to(this.face.scale, {x: 1, y: 1, duration: 0.25, ease: 'back.out(3)'});
        };
        this.on('pointerup', release);
        this.on('pointerupoutside', release);
        this.on('pointertap', () => {
            if (!this.enabled) return;
            if (this.sound) audio.play(this.sound);
            this.onTap?.();
        });
    }

    #draw() {
        const {width: w, height: h, color, dark, textColor, size, label, icon} = this.opts;
        this.face.removeChildren().forEach(c => c.destroy());
        const g = new Graphics();
        g.roundRect(-w / 2, -h / 2 + 6, w, h, Math.min(h / 2, 26)).fill(dark);
        g.roundRect(-w / 2, -h / 2, w, h, Math.min(h / 2, 26)).fill(color);
        g.roundRect(-w / 2 + 10, -h / 2 + 6, w - 20, h * 0.28, Math.min(h / 4, 14)).fill({color: 0xffffff, alpha: 0.18});
        this.face.addChild(g);
        const iconSize = this.opts.iconSize ?? Math.min(h * 0.5, 46);
        let iconG;
        if (icon) iconG = this.face.addChild(drawIcon(new Graphics(), icon, iconSize, textColor));
        if (label) {
            const t = this.face.addChild(text(label, {size, color: textColor}));
            if (iconG) {
                const total = iconSize + 14 + t.width;
                iconG.x = -total / 2 + iconSize / 2;
                t.x = iconG.x + iconSize / 2 + 14 + t.width / 2;
            }
        }
    }

    set({label, icon, color, dark, textColor} = {}) {
        if (label !== undefined) this.opts.label = label;
        if (icon !== undefined) this.opts.icon = icon;
        if (color !== undefined) this.opts.color = color;
        if (dark !== undefined) this.opts.dark = dark;
        if (textColor !== undefined) this.opts.textColor = textColor;
        this.#draw();
    }

    setEnabled(on) {
        this.enabled = on;
        this.alpha = on ? 1 : 0.45;
        this.cursor = on ? 'pointer' : 'default';
    }
}

/** White rounded card with a soft shadow. */
export const panel = (w, h, {color = COLORS.panel, alpha = 1, radius = 28} = {}) => {
    const g = new Graphics();
    g.roundRect(4, 10, w, h, radius).fill({color: 0x0b0f2e, alpha: 0.18});
    g.roundRect(0, 0, w, h, radius).fill({color, alpha});
    return g;
};

/** Modal window over everything: title, message and buttons. */
export class Dialog extends Container {
    constructor({title, message, buttons = [], width = 760, extra, extraHeight = extra?.height ?? 0}) {
        super();
        this.eventMode = 'static';
        const dim = new Graphics().rect(-2000, -2000, DESIGN_WIDTH + 4000, DESIGN_HEIGHT + 4000).fill({color: 0x0b0f2e, alpha: 0.55});
        this.addChild(dim);
        const box = new Container();
        this.addChild(box);
        let y = 50;
        const items = [];
        if (title) {
            const t = text(title, {size: 56, color: COLORS.primaryDark});
            t.y = y + 20;
            items.push(t);
            y += 90;
        }
        if (extra) {
            extra.y = y + extraHeight / 2;
            items.push(extra);
            y += extraHeight + 20;
        }
        if (message) {
            const m = text(message, {size: 32, color: COLORS.ink, weight: '600', wrap: width - 100});
            m.y = y + m.height / 2;
            items.push(m);
            y += m.height + 40;
        }
        const btnH = 96;
        const gap = 24;
        const btnW = Math.min(300, (width - 80 - gap * (buttons.length - 1)) / Math.max(1, buttons.length));
        const height = y + (buttons.length ? btnH + 40 : 0);
        box.addChild(panel(width, height));
        for (const item of items) {
            item.x = width / 2 + (item.x || 0);
            box.addChild(item);
        }
        buttons.forEach((b, i) => {
            const btn = new UIButton({width: btnW, height: btnH, size: 32, ...b, onTap: () => { this.close(); b.onTap?.(); }});
            btn.x = width / 2 + (i - (buttons.length - 1) / 2) * (btnW + gap);
            btn.y = y + btnH / 2;
            box.addChild(btn);
        });
        box.pivot.set(width / 2, height / 2);
        box.position.set(DESIGN_WIDTH / 2, DESIGN_HEIGHT / 2);
        gsap.from(dim, {alpha: 0, duration: 0.2});
        gsap.from(box.scale, {x: 0.6, y: 0.6, duration: 0.45, ease: 'back.out(2)'});
        gsap.from(box, {alpha: 0, duration: 0.2});
        this.box = box;
    }

    close() {
        this.eventMode = 'none';
        killTweensDeep(this);
        gsap.to(this, {alpha: 0, duration: 0.15, onComplete: () => destroyDeep(this)});
    }
}

/** Short message near the top of the screen. */
export const toast = (parent, message, color = COLORS.ink) => {
    const c = new Container();
    const t = text(message, {size: 30, color: COLORS.white, weight: '700'});
    const w = t.width + 60;
    c.addChild(new Graphics().roundRect(-w / 2, -32, w, 64, 32).fill({color, alpha: 0.92}));
    c.addChild(t);
    c.position.set(DESIGN_WIDTH / 2, 200);
    c.eventMode = 'none';
    parent.addChild(c);
    gsap.from(c, {y: 160, alpha: 0, duration: 0.25});
    gsap.to(c, {alpha: 0, delay: 2.2, duration: 0.3, onComplete: () => c.destroy({children: true})});
    return c;
};

/** A toast that replaces the previous one shown through the same holder (step-by-step hints). */
export const stepToast = (parent, holder, message, color) => {
    const prev = holder.toast;
    if (prev && !prev.destroyed) {
        gsap.killTweensOf(prev);
        prev.destroy({children: true});
    }
    holder.toast = message ? toast(parent, message, color) : null;
};

/** Short electrical discharges from the outer stars. */
export const victorySparks = (parent, x, y) => {
    const color = x < 0 ? COLORS.blue : COLORS.primary;
    for (const [angle, length, delay] of [[0, 98, 0], [-0.48, 72, 0.06], [0.48, 62, 0.12]]) {
        const spark = new Graphics()
            .moveTo(0, 0)
            .lineTo(length * 0.47, -8)
            .lineTo(length * 0.39, 7)
            .lineTo(length - 12, 0)
            .stroke({color, width: 5, cap: 'round', join: 'round'})
            .circle(length, 0, 3.5).fill(color);
        spark.position.set(x, y);
        spark.rotation = angle + (x < 0 ? Math.PI : 0);
        spark.alpha = 0;
        spark.scale.set(0.35);
        parent.addChildAt(spark, 0);
        gsap.to(spark.scale, {x: 1, y: 1, delay, duration: 0.17, ease: 'power2.out'});
        gsap.to(spark, {
            delay,
            keyframes: [
                {alpha: 1, duration: 0.07},
                {alpha: 0, duration: 0.38, ease: 'power1.in'}
            ],
            onComplete: () => spark.destroy()
        });
    }
};

/** Little particle puff (star pick-up, balloon pop). */
export const burst = (parent, x, y, color, count = 12, radius = 70) => {
    for (let i = 0; i < count; i++) {
        const p = new Graphics().circle(0, 0, 4 + Math.random() * 5).fill(color);
        p.position.set(x, y);
        parent.addChild(p);
        const a = i / count * Math.PI * 2;
        gsap.to(p, {
            x: x + Math.cos(a) * radius, y: y + Math.sin(a) * radius, alpha: 0, duration: 0.6, ease: 'power2.out',
            onComplete: () => p.destroy()
        });
    }
};

/** Stop every GSAP tween on a display object and its descendants (call before destroy). */
export const killTweensDeep = obj => {
    if (!obj || obj.destroyed) return;
    gsap.killTweensOf(obj);
    if (obj.scale) gsap.killTweensOf(obj.scale);
    if (obj.position) gsap.killTweensOf(obj.position);
    for (const child of obj.children ?? []) killTweensDeep(child);
};

/** Destroy a display object safely, stopping its tweens first. */
export const destroyDeep = obj => {
    killTweensDeep(obj);
    if (!obj.destroyed) obj.destroy({children: true});
};

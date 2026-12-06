import {Container, Graphics} from "pixi.js";
import {DESIGN_WIDTH} from "../constants/constants.js";
import {RULES} from "../i18n/rules-uk.js";
import {PART_NAMES} from "../i18n/uk.js";
import {COLORS, text} from "../ui/theme.js";
import {destroyDeep, panel, UIButton} from "../ui/widgets.js";
import {partIcon} from "../view/part-views.js";

const MARGIN = 62;
const WIDTH = DESIGN_WIDTH - MARGIN * 2;
const CARD_W = (WIDTH - 24) / 2;
const CARD_H = 138;

export class RulesScene extends Container {
    constructor(manager, {back}) {
        super();

        const backButton = new UIButton({
            label: 'Назад', icon: 'back', width: 196, height: 82, size: 30,
            onTap: () => manager.go(back)
        });
        backButton.position.set(MARGIN + 98, 80);
        this.addChild(backButton);

        const title = text('Правила гри', {size: 64, color: COLORS.white, stroke: COLORS.primaryDark});
        title.position.set(DESIGN_WIDTH / 2, 80);
        this.addChild(title);

        const gap = 12;
        const width = (WIDTH - gap * (RULES.length - 1)) / RULES.length;
        this.tabs = RULES.map(({tab}, i) => {
            const button = new UIButton({label: tab, width, height: 72, size: 27, onTap: () => this.#show(i)});
            button.position.set(MARGIN + width / 2 + i * (width + gap), 183);
            this.addChild(button);
            return button;
        });

        this.content = this.addChild(new Container());
        this.content.position.set(MARGIN, 264);
        this.#show(0);
    }

    #show(index) {
        if (index === this.index) return;
        this.index = index;
        this.tabs.forEach((button, i) => {
            const active = i === index;
            button.set({
                color: active ? COLORS.white : COLORS.primary,
                dark: active ? 0xc7d2fe : COLORS.primaryDark,
                textColor: active ? COLORS.primaryDark : COLORS.white
            });
        });

        this.content.removeChildren().forEach(destroyDeep);
        const {intro, cards, parts} = RULES[index];
        const description = text(intro, {size: 29, color: COLORS.white, weight: '700', align: 'left'});
        description.position.set(6, 0);
        this.content.addChild(description);

        const entries = cards ?? Object.entries(parts).map(([type, message]) => [PART_NAMES[type], message, type]);
        entries.forEach(([name, message, type], i) => {
            const card = this.#card(name, message, type);
            card.position.set((i % 2) * (CARD_W + 24), 42 + Math.floor(i / 2) * (CARD_H + 12));
            this.content.addChild(card);
        });
    }

    #card(name, message, type) {
        const card = new Container();
        card.addChild(panel(CARD_W, CARD_H, {radius: 22}));
        const left = type ? 142 : 28;
        if (type) {
            card.addChild(new Graphics().roundRect(16, 15, 108, 108, 18).fill(0xeef2ff));
            const icon = partIcon(type, undefined, 86);
            const {x, y, width, height} = icon.getLocalBounds();
            const scale = Math.min(icon.scale.x, 86 / width, 86 / height);
            icon.scale.set(scale);
            icon.position.set(70 - (x + width / 2) * scale, 69 - (y + height / 2) * scale);
            card.addChild(icon);
        }

        const title = text(name, {size: 31, color: COLORS.primaryDark, align: 'left'});
        title.position.set(left, 28);
        card.addChild(title);
        const body = text(message, {
            size: 22, color: COLORS.ink, weight: '600', align: 'left', wrap: CARD_W - left - 24
        });
        body.position.set(left, 51 + body.height / 2);
        card.addChild(body);
        return card;
    }
}

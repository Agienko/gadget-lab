export default {
    type: 'domino',
    draw: g => {
        g.roundRect(-12, -55, 24, 110, 5).fill(0x1e293b).stroke({width: 2, color: 0x0f172a});
        g.moveTo(-8, 0).lineTo(8, 0).stroke({width: 2, color: 0xffffff, alpha: 0.7});
        for (const y of [-34, -18, 18, 34]) g.circle(0, y, 3.5).fill(0xffffff);
        g.roundRect(-9, -51, 5, 100, 2).fill({color: 0xffffff, alpha: 0.12});
    }
};

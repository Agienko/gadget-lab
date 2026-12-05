export default {
    type: 'heavyBall',
    draw: g => {
        g.circle(0, 0, 38).fill(0x334155).stroke({width: 4, color: 0x1e293b});
        g.circle(10, -12, 6).fill(0x0f172a);
        g.circle(-4, -16, 6).fill(0x0f172a);
        g.circle(4, -2, 6).fill(0x0f172a);
        g.circle(-14, -14, 9).fill({color: 0xffffff, alpha: 0.18});
    }
};

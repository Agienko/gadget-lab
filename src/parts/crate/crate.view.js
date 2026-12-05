export default {
    type: 'crate',
    draw: g => {
        g.roundRect(-40, -40, 80, 80, 6).fill(0xe7a249).stroke({width: 5, color: 0xa8641c});
        g.rect(-34, -34, 68, 68).stroke({width: 3, color: 0xa8641c, alpha: 0.7});
        g.moveTo(-32, -32).lineTo(32, 32).stroke({width: 7, color: 0xc27d2c});
        g.moveTo(-32, -32).lineTo(32, 32).stroke({width: 2, color: 0xa8641c, alpha: 0.6});
    }
};

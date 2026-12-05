export default {
    type: 'balloon',
    // A popped balloon is removed from the simulation but its view hides itself here.
    keepWhenRemoved: true,
    draw: g => {
        g.moveTo(0, 44).bezierCurveTo(8, 56, -8, 66, 2, 80).stroke({width: 2, color: 0x64748b});
        g.ellipse(0, -2, 38, 44).fill(0xec4899).stroke({width: 3, color: 0xbe185d});
        g.poly([-6, 46, 6, 46, 0, 38]).fill(0xbe185d);
        g.ellipse(-13, -18, 9, 15).fill({color: 0xffffff, alpha: 0.45});
    },
    sync: (view, inst) => {
        if (inst.state.popped && view.visible) view.visible = false;
    }
};

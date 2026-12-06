// Design resolution (landscape only).
export const DESIGN_WIDTH = 1920;
export const DESIGN_HEIGHT = 1080;

// Physics world (the board) in world pixels; placed on screen at BOARD_X/BOARD_Y.
export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 900;
// The board is shown scaled down: the side panel gets room for readable cells.
export const BOARD_SCALE = 0.9;
export const BOARD_X = 24;
export const BOARD_Y = 195;

// Side panel (inventory / editor palette).
export const PANEL_X = BOARD_X + WORLD_WIDTH * BOARD_SCALE + 20;
export const PANEL_Y = 150;
export const PANEL_WIDTH = DESIGN_WIDTH - PANEL_X - 24;
export const PANEL_HEIGHT = WORLD_HEIGHT;

// Simulation.
export const PHYSICS_STEP_MS = 1000 / 120;
export const GRAVITY_SCALE = 0.0012;
export const GRID = 10;
export const ROTATE_SNAP_DEG = 15;
export const GOAL_HOLD_STEPS = 60; // a ball must rest in a basket this many steps (0.5 s)

export const STORAGE_KEY = 'gadget-lab';

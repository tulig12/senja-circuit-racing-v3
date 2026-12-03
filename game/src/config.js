// Senja Circuit v3 — config: every number the race is tuned from.
// One closed loop around the lake at Telaga Senja, eight cars, three laps.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 4000;
export const WORLD_H = 2600;
export const TRACK_HALF = 105; // half the asphalt width, in world px
export const LAP_COUNT = 3;
export const CHECKPOINTS = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];

// The loop, counter-clockwise: south straight (start/finish), mosque hairpin
// at the east end, S-curves north-east, lakeside straight along the north,
// palm sweep at the west end, warung corner south-west, home.
export const CONTROL_POINTS = [
  [600, 2050], [1400, 2120], [2200, 2080], [2850, 1980],
  [3200, 1950], [3350, 1800], [3300, 1450], [3150, 1100],
  [2950, 800], [2650, 620], [2200, 540], [1500, 500],
  [950, 520], [650, 700], [520, 1050], [560, 1500], [650, 1850],
];

export const LAKE = { x: 2000, y: 1250, rx: 880, ry: 540 };

// Glowing speed strips: world points the pads sit nearest to.
export const PAD_SPOTS = [[1600, 500], [1800, 2100], [2900, 650]];

export const PLAYER_DEF = { name: 'Rani', color: '#f2c200', dark: '#a88400', num: 7 };

// top: share of the player's top speed. corner: share of the corner speed
// limit. style drives each rival's habits on the track.
export const RIVALS = [
  { name: 'Bimo', color: '#2f6fd0', dark: '#1d4a8f', num: 3, top: 0.97, corner: 1.0, style: 'steady' },
  { name: 'Sari', color: '#d0342c', dark: '#8f1f1a', num: 11, top: 0.985, corner: 0.96, style: 'late' },
  { name: 'Pak Darto', color: '#2e8b57', dark: '#1c5c39', num: 27, top: 0.975, corner: 1.07, style: 'smooth' },
  { name: 'Dewi', color: '#8a4fd0', dark: '#5c2f92', num: 5, top: 0.995, corner: 0.98, style: 'straight' },
  { name: 'Agus', color: '#e07b1f', dark: '#9a5210', num: 8, top: 0.97, corner: 1.0, style: 'defend' },
  { name: 'Joko', color: '#e8e8e8', dark: '#9a9a9a', num: 19, top: 1.01, corner: 0.95, style: 'fade' },
  { name: 'Lastri', color: '#e75480', dark: '#a32c52', num: 44, top: 0.95, corner: 1.0, style: 'climb' },
];

export const PHYSICS = {
  maxSpeed: 640, // px/s, the player's top speed on a straight
  accel: 420,
  brake: 760,
  reverseMax: 170,
  drag: 0.22, // per second, air + rolling
  grassDrag: 1.15, // extra drag off the asphalt
  steerRate: 2.7, // rad/s at low speed
  steerHighSpeed: 0.52, // share of steer rate kept at top speed
  grip: 9.0, // how fast sideways slide is killed
  driftGrip: 2.4, // grip while sliding
  boostAccel: 520, // extra acceleration while brake-boost fires
  boostTop: 780, // top speed while boosting
  nitroAccel: 640,
  nitroTop: 800,
  nitroTime: 1.1,
  nitroRecharge: 4.0,
  padBoost: 210, // instant speed added by a glowing strip
};

export const CAR_W = 46;
export const CAR_H = 24;

// Dusk palettes, lap 1 -> lap 3. The race visibly travels into the evening.
export const PALETTES = [
  { grass: '#7da05a', grassDark: '#6b8f4c', lake: '#4a7fa8', lakeGlow: '#e8913a', asphalt: '#3d3d44', line: '#e8e6da', kerbA: '#c23b2e', kerbB: '#efe9d8', light: 0.25, sky: '#ff9a3c' },
  { grass: '#5d7a44', grassDark: '#4d6839', lake: '#3a5f86', lakeGlow: '#d96f2e', asphalt: '#33333a', line: '#ddd9cb', kerbA: '#b03327', kerbB: '#e6dfcd', light: 0.6, sky: '#8a5a9e' },
  { grass: '#33402a', grassDark: '#2a3522', lake: '#1c2f47', lakeGlow: '#c25a24', asphalt: '#26262d', line: '#cfcaba', kerbA: '#93281f', kerbB: '#d8d0ba', light: 1.0, sky: '#2c2140' },
];

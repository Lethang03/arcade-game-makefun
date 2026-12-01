// NOVA DRIFT — Salvage Run: all tuning in one place.
// The playfield is a 960x600 canvas. The salvage ship Kestrel flies free
// anywhere in it; void drones stream in from above in escalating waves.
export const CANVAS = { width: 960, height: 600 };

// Fixed simulation step (seconds) — the world advances in 1/60 slices.
export const STEP = 1 / 60;

// Where the ship is allowed to fly (below the HUD bar, inside the frame).
export const FIELD = { left: 10, right: 950, top: 66, bottom: 590 };

export const PLAYER = {
  radius: 14,
  speed: 345,        // top speed the drag model settles at
  accel: 2700,       // thrust acceleration
  drag: 6.2,         // velocity damping per second
  fireInterval: 0.16,
  rapidInterval: 0.09,
  bulletSpeed: 730,
  lives: 3,
  invulnerable: 2.0, // seconds of blink after a hit
  bombs: 2,
};

// Enemy table: hp, size, speed, score, colour, shape, and how often they shoot.
export const ENEMIES = {
  drone:  { hp: 1, radius: 15, speed: 72,  score: 100,  color: '#ff5d8f', shape: 'drone',  shootEvery: 2.6, bulletSpeed: 205 },
  dart:   { hp: 1, radius: 12, speed: 195, score: 150,  color: '#ffb347', shape: 'dart',   shootEvery: 0,   bulletSpeed: 0 },
  weaver: { hp: 2, radius: 16, speed: 112, score: 200,  color: '#b06bff', shape: 'weaver', shootEvery: 1.9, bulletSpeed: 245 },
  tank:   { hp: 5, radius: 26, speed: 44,  score: 400,  color: '#ff3b30', shape: 'tank',   shootEvery: 3.2, bulletSpeed: 175 },
  boss:   { hp: 60, radius: 52, speed: 58, score: 5000, color: '#ff2d78', shape: 'boss',   shootEvery: 1.4, bulletSpeed: 245 },
};

// Wave recipe: how many of each drone type a wave brings, and how the
// difficulty ramps (faster drones, shorter spawn gaps, tougher tanks).
export const WAVES = {
  bossEvery: 5,
  spawnInterval: 1.15,
  minSpawnInterval: 0.45,
  intervalScale: 0.94, // spawn gap multiplier per wave
  speedPerWave: 0.06,  // +6% enemy speed per wave
  // Build the spawn queue for wave n (boss waves add the Void Maw on top).
  comp(wave) {
    const queue = [];
    const add = (type, n) => { for (let i = 0; i < n; i++) queue.push(type); };
    add('drone', 4 + wave);
    if (wave >= 2) add('dart', 2 + Math.floor(wave / 2));
    if (wave >= 3) add('weaver', 1 + Math.floor(wave / 2));
    if (wave >= 4) add('tank', Math.floor(wave / 3));
    return queue;
  },
};

// Scoring: kills chain a combo; every 4 chained kills raise the multiplier
// (x1..x8) until the 2.5s combo window runs out or the ship is hit.
export const COMBO = { window: 2.5, maxMult: 8, salvage: 25, waveBonus: 100 };

// Power-up drops: colour, HUD label, and how long the effect lasts (0 = instant).
export const POWERUPS = {
  spread: { color: '#4de3ff', label: 'TRIPLE SHOT', dur: 12 },
  rapid:  { color: '#ffe14d', label: 'RAPID FIRE',  dur: 10 },
  shield: { color: '#7dff8a', label: 'SHIELD',      dur: 10 },
  bomb:   { color: '#ff8a5c', label: '+1 BOMB',      dur: 0 },
  magnet: { color: '#c98aff', label: 'MAGNET',       dur: 12 },
};

// Chance a destroyed enemy leaves something behind (salvage or a power-up).
export const DROP_CHANCE = 0.22;

export const STAR_COUNT = 90;

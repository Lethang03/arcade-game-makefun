// NOVA DRIFT — Salvage Run: tuning, the drone table and the wave table.
// One file holds every number that shapes the game, so the feel can be
// retuned without touching the simulation or the drawing.

export const VIEW = { width: 1280, height: 800 };

// The salvage ship Kestrel.
export const SHIP = {
  radius: 16,
  accel: 2600,
  maxSpeed: 460,
  drag: 3.2,
  fireInterval: 0.16,
  rapidFireInterval: 0.075,
  bulletSpeed: 780,
  bulletDamage: 1,
  startLives: 3,
  startBombs: 2,
  maxBombs: 5,
  invulnerableAfterHit: 2.2,
  respawnY: 660,
};

// Scoring.
export const SCORE = {
  gem: 25,
  waveClear: 100, // times the wave number
  bossKill: 2000,
  comboWindow: 2.6, // seconds a kill chain stays alive
  comboStep: 5, // kills per multiplier step
  maxMultiplier: 8,
};

// Power-up durations, in seconds.
export const POWER_TIMERS = {
  triple: 12,
  rapid: 10,
  shield: 12,
  magnet: 10,
};

// The bomb: damage to every drone on screen, and it wipes enemy bullets.
export const BOMB = {
  damage: 30,
  flash: 0.45,
  shake: 14,
};

// One drone kind: how it looks, moves and pays.
export const DRONES = {
  mite: {
    label: 'MITE',
    hp: 1, score: 50, radius: 13, speed: 150, color: '#ff5d8f',
    glow: '#ff2e63', fire: 0,
  },
  weaver: {
    label: 'WEAVER',
    hp: 2, score: 100, radius: 16, speed: 120, color: '#ffb020',
    glow: '#ff8c00', fire: 0,
  },
  gunner: {
    label: 'GUNNER',
    hp: 3, score: 150, radius: 18, speed: 80, color: '#c26bff',
    glow: '#9d4edd', fire: 2.1, // seconds between aimed shots
  },
  brute: {
    label: 'BRUTE',
    hp: 6, score: 250, radius: 26, speed: 55, color: '#ff4d4d',
    glow: '#ff1e1e', fire: 3.4,
  },
};

// The Void Maw, boss of every fifth wave.
export const BOSS = {
  label: 'VOID MAW',
  hp: 80, score: 2000, radius: 64,
  color: '#ff2e63', glow: '#ff006e',
  ringInterval: 3.2, // seconds between radial bullet rings
  summonInterval: 6.5, // seconds between mite escorts
};

// Waves: which drones a wave fields, before the count scaling below.
// Boss waves (every 5th) field the Void Maw plus a light escort.
export function waveComposition(wave) {
  const table = [
    ['mite', 'mite', 'mite', 'weaver'],
    ['mite', 'mite', 'weaver', 'weaver'],
    ['mite', 'weaver', 'weaver', 'gunner'],
    ['weaver', 'weaver', 'gunner', 'gunner'],
    ['mite', 'weaver', 'gunner', 'brute'],
    ['weaver', 'gunner', 'gunner', 'brute'],
    ['gunner', 'gunner', 'brute', 'brute'],
    ['weaver', 'weaver', 'gunner', 'brute'],
  ];
  const row = table[(wave - 1) % table.length];
  const count = 6 + wave * 2;
  const kinds = [];
  for (let i = 0; i < count; i++) kinds.push(row[i % row.length]);
  return kinds;
}

// How fast a wave's drones get, and how many hit points they gain, as
// the run goes on. Kept gentle: the pressure comes from numbers, not
// from drones that outrun the ship.
export function waveScaling(wave) {
  return {
    speed: 1 + Math.min(0.6, (wave - 1) * 0.05),
    hpBonus: wave >= 6 ? 1 : 0,
  };
}

export const POWERUPS = ['triple', 'rapid', 'shield', 'magnet', 'bomb'];
export const POWERUP_DROP_CHANCE = 0.12;
export const GEM_DROP_CHANCE = 0.85;
export const GEM_SCORE = 25;

// NOVA DRIFT — Salvage Run: the simulation. One state object holds the
// ship, the drones, the boss, the bullets, the salvage, the combo and the
// score; step() advances it one frame from the input. The renderer only
// reads it, never writes it.
//
// The driver for screenshots and playtests reads these fields, so their
// names are part of the contract: phase, score, lives, wave, kills,
// combo, mult, enemies, bullets, pickups, boss {hp, maxHp, entered},
// finalScore.

import {
  VIEW, SHIP, SCORE, POWER_TIMERS, BOMB, DRONES, BOSS,
  waveComposition, waveScaling, POWERUPS,
  POWERUP_DROP_CHANCE, GEM_DROP_CHANCE, GEM_SCORE,
} from './config.js';
import { pick, range } from './random.js';

export function createWorld(rng, bestScore) {
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: rng() * VIEW.width,
      y: rng() * VIEW.height,
      speed: 18 + rng() * 60,
      size: rng() < 0.85 ? 1 : 2,
      tw: rng() * Math.PI * 2,
    });
  }
  const state = {
    rng,
    phase: 'title', // title | playing | over
    screen: 'title',
    paused: false,
    time: 0,
    score: 0,
    lives: SHIP.startLives,
    bombs: SHIP.startBombs,
    wave: 0,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    mult: 1,
    enemies: [],
    bullets: [], // the player's bullets
    enemyBullets: [],
    pickups: [], // salvage gems and power-ups
    particles: [],
    stars,
    boss: null,
    ship: {
      x: VIEW.width / 2, y: SHIP.respawnY, vx: 0, vy: 0,
      invuln: 0, fireTimer: 0, alive: true,
    },
    timers: { triple: 0, rapid: 0, shield: 0, magnet: 0 },
    bombFlash: 0,
    shake: 0,
    waveState: 'idle', // idle | spawning | fighting | clear | intermission
    spawnQueue: [],
    spawnTimer: 0,
    clearTimer: 0,
    finalScore: 0,
    best: bestScore || 0,
    newBest: false,
    waveBonus: 0,
    attract: [],
  };
  seedAttract(state);
  return state;
}

// A few drones drift down the title screen so it is alive before launch.
function seedAttract(state) {
  state.attract = [];
  const kinds = Object.keys(DRONES);
  for (let i = 0; i < 9; i++) {
    state.attract.push({
      kind: kinds[i % kinds.length],
      x: range(state.rng, 60, VIEW.width - 60),
      y: range(state.rng, 0, VIEW.height),
      speed: range(state.rng, 24, 60),
      sway: range(state.rng, 0, Math.PI * 2),
      r: DRONES[kinds[i % kinds.length]].radius,
    });
  }
}

// Begin a fresh run: reset everything and open wave 1.
export function startRun(state) {
  state.phase = 'playing';
  state.screen = 'play';
  state.paused = false;
  state.time = 0;
  state.score = 0;
  state.lives = SHIP.startLives;
  state.bombs = SHIP.startBombs;
  state.wave = 0;
  state.kills = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.mult = 1;
  state.enemies = [];
  state.bullets = [];
  state.enemyBullets = [];
  state.pickups = [];
  state.particles = [];
  state.boss = null;
  state.ship.x = VIEW.width / 2;
  state.ship.y = SHIP.respawnY;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.invuln = 1;
  state.ship.fireTimer = 0;
  state.ship.alive = true;
  state.timers = { triple: 0, rapid: 0, shield: 0, magnet: 0 };
  state.bombFlash = 0;
  state.shake = 0;
  state.finalScore = 0;
  state.newBest = false;
  state.waveBonus = 0;
  state.attract = [];
  nextWave(state);
}

// Open the next wave: build its spawn queue, or the boss on a fifth wave.
export function nextWave(state) {
  state.wave += 1;
  state.waveState = 'spawning';
  state.spawnTimer = 0.4;
  const scale = waveScaling(state.wave);
  state.spawnQueue = waveComposition(state.wave).map((kind) => ({ kind, scale }));
  if (state.wave % 5 === 0) {
    summonBoss(state);
    // A boss wave fields a light escort, not the full queue.
    state.spawnQueue = state.spawnQueue.slice(0, 6);
  }
}

export function summonBoss(state) {
  state.boss = {
    kind: 'boss',
    x: VIEW.width / 2,
    y: -90,
    vx: 0,
    vy: 0,
    t: 0,
    hp: BOSS.hp,
    maxHp: BOSS.hp,
    r: BOSS.radius,
    entered: false,
    ringTimer: 2.2,
    summonTimer: BOSS.summonInterval,
  };
}

function spawnDrone(state, kind, scale) {
  const def = DRONES[kind];
  const hp = def.hp + (scale.hpBonus || 0);
  state.enemies.push({
    kind,
    x: range(state.rng, 50, VIEW.width - 50),
    y: range(state.rng, -90, -30),
    vx: 0,
    vy: 0,
    hp,
    maxHp: hp,
    r: def.radius,
    score: def.score,
    color: def.color,
    glow: def.glow,
    speed: def.speed * scale.speed,
    fireTimer: range(state.rng, 1.2, 2.6),
    fireEvery: def.fire || 0,
    sway: range(state.rng, 0, Math.PI * 2),
    swaySpeed: range(state.rng, 1.2, 2.4),
    hoverY: range(state.rng, 130, 260),
    t: 0,
  });
}

function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const s = range(state.rng, speed * 0.3, speed);
    state.particles.push({
      kind: 'spark',
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: range(state.rng, 0.3, 0.7), maxLife: 0.7,
      size: range(state.rng, 2, 4.5), color,
    });
  }
}

function floater(state, x, y, text, color) {
  state.particles.push({
    kind: 'text', x, y, vx: 0, vy: -46,
    life: 0.9, maxLife: 0.9, size: 15, color, text,
  });
}

function addScore(state, base, x, y) {
  const gained = base * state.mult;
  state.score += gained;
  if (x !== undefined) floater(state, x, y, `+${gained}`, '#7df9ff');
  return gained;
}

// A kill feeds the combo: each kill inside the window raises the chain,
// and every five chained kills step the multiplier up, to x8.
function noteKill(state) {
  state.kills += 1;
  state.combo += 1;
  state.comboTimer = SCORE.comboWindow;
  state.mult = Math.min(
    SCORE.maxMultiplier,
    1 + Math.floor(state.combo / SCORE.comboStep),
  );
}

function dropSalvage(state, enemy) {
  if (state.rng() < GEM_DROP_CHANCE) {
    const n = 1 + Math.floor(state.rng() * 3);
    for (let i = 0; i < n; i++) {
      state.pickups.push({
        kind: 'gem',
        x: enemy.x + range(state.rng, -14, 14),
        y: enemy.y + range(state.rng, -10, 10),
        vx: range(state.rng, -30, 30),
        vy: range(state.rng, 30, 90),
        r: 7,
      });
    }
  }
  if (state.rng() < POWERUP_DROP_CHANCE) {
    state.pickups.push({
      kind: 'power',
      power: pick(state.rng, POWERUPS),
      x: enemy.x,
      y: enemy.y,
      vx: 0,
      vy: 55,
      r: 13,
    });
  }
}

function applyPowerup(state, power) {
  const t = state.timers;
  if (power === 'triple') t.triple = POWER_TIMERS.triple;
  else if (power === 'rapid') t.rapid = POWER_TIMERS.rapid;
  else if (power === 'shield') t.shield = POWER_TIMERS.shield;
  else if (power === 'magnet') t.magnet = POWER_TIMERS.magnet;
  else if (power === 'bomb') state.bombs = Math.min(SHIP.maxBombs, state.bombs + 1);
}

function killDrone(state, enemy, audio) {
  noteKill(state);
  addScore(state, enemy.score, enemy.x, enemy.y);
  burst(state, enemy.x, enemy.y, enemy.glow, enemy.r > 20 ? 22 : 14, 260);
  dropSalvage(state, enemy);
  if (audio) audio.explode(enemy.r > 20);
}

function killBoss(state, audio) {
  if (!state.boss) return;
  noteKill(state);
  addScore(state, BOSS.score, state.boss.x, state.boss.y);
  burst(state, state.boss.x, state.boss.y, BOSS.glow, 60, 420);
  burst(state, state.boss.x, state.boss.y, '#ffffff', 30, 300);
  state.particles.push({
    kind: 'ring', x: state.boss.x, y: state.boss.y,
    vx: 0, vy: 0, life: 0.6, maxLife: 0.6, size: 10, color: '#ff2e63',
  });
  for (let i = 0; i < 6; i++) dropSalvage(state, state.boss);
  if (audio) audio.explode(true);
  state.boss = null;
}

// The bomb: every drone takes heavy damage, every enemy bullet is wiped,
// the screen flashes. It never hurts the ship.
export function useBomb(state, audio) {
  if (state.phase !== 'playing' || state.paused) return false;
  if (state.bombs <= 0) return false;
  state.bombs -= 1;
  state.bombFlash = BOMB.flash;
  state.shake = BOMB.shake;
  state.enemyBullets = [];
  for (const e of state.enemies) {
    e.hp -= BOMB.damage;
    burst(state, e.x, e.y, '#ffffff', 6, 200);
  }
  if (state.boss) {
    state.boss.hp -= BOMB.damage;
    burst(state, state.boss.x, state.boss.y, '#ffffff', 16, 320);
  }
  if (audio) audio.bomb();
  return true;
}

// A hit on the ship: the shield eats it, else a life is lost. At zero
// lives the run ends and the game-over screen takes the final score.
export function hurtPlayer(state, audio) {
  const ship = state.ship;
  if (state.phase !== 'playing' || ship.invuln > 0 || !ship.alive) return;
  if (state.timers.shield > 0) {
    state.timers.shield = 0;
    ship.invuln = 1.4;
    burst(state, ship.x, ship.y, '#7df9ff', 18, 300);
    floater(state, ship.x, ship.y - 30, 'SHIELD DOWN', '#7df9ff');
    if (audio) audio.hit();
    return;
  }
  state.lives -= 1;
  state.combo = 0;
  state.mult = 1;
  state.comboTimer = 0;
  burst(state, ship.x, ship.y, '#ff5d8f', 30, 380);
  state.shake = 10;
  if (audio) audio.hit();
  if (state.lives <= 0) {
    ship.alive = false;
    state.phase = 'over';
    state.screen = 'over';
    state.finalScore = state.score;
    state.newBest = state.score > state.best;
    if (state.newBest) state.best = state.score;
    // Score popups would drift across the game-over panel; drop them.
    state.particles = state.particles.filter((p) => p.kind !== 'text');
    if (audio) audio.gameOver();
  } else {
    ship.invuln = SHIP.invulnerableAfterHit;
    ship.x = VIEW.width / 2;
    ship.y = SHIP.respawnY;
    ship.vx = 0;
    ship.vy = 0;
  }
}

function firePlayer(state, audio) {
  const ship = state.ship;
  const triple = state.timers.triple > 0;
  const angles = triple ? [-0.16, 0, 0.16] : [0];
  for (const a of angles) {
    state.bullets.push({
      x: ship.x + Math.sin(a) * 10,
      y: ship.y - 18,
      vx: Math.sin(a) * SHIP.bulletSpeed,
      vy: -Math.cos(a) * SHIP.bulletSpeed,
      r: 4,
      dmg: SHIP.bulletDamage,
    });
  }
  if (audio) audio.shoot();
}

function enemyShoot(state, enemy) {
  const ship = state.ship;
  const dx = ship.x - enemy.x;
  const dy = ship.y - enemy.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 230;
  state.enemyBullets.push({
    x: enemy.x, y: enemy.y + enemy.r,
    vx: (dx / d) * speed, vy: (dy / d) * speed,
    r: 5,
  });
  if (enemy.kind === 'brute') {
    // Brutes fire a three-way spread.
    for (const a of [-0.35, 0.35]) {
      state.enemyBullets.push({
        x: enemy.x, y: enemy.y + enemy.r,
        vx: (dx / d) * speed + Math.sin(a) * 120,
        vy: (dy / d) * speed + Math.cos(a) * 60,
        r: 5,
      });
    }
  }
}

function bossRing(state) {
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + state.boss.t * 0.3;
    state.enemyBullets.push({
      x: state.boss.x, y: state.boss.y,
      vx: Math.cos(a) * 175, vy: Math.sin(a) * 175,
      r: 6,
    });
  }
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// One frame of the run. `input` carries the steering and fire state the
// main loop read this frame; `audio` may be null (headless staging).
export function step(state, input, dt, audio) {
  state.time += dt;
  if (state.bombFlash > 0) state.bombFlash -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  for (const s of state.stars) {
    s.y += s.speed * dt;
    if (s.y > VIEW.height) {
      s.y = -2;
      s.x = state.rng() * VIEW.width;
    }
  }

  if (state.phase === 'title') {
    for (const d of state.attract) {
      d.y += d.speed * dt;
      d.sway += dt;
      d.x += Math.sin(d.sway) * 12 * dt;
      if (d.y > VIEW.height + 40) {
        d.y = -40;
        d.x = range(state.rng, 60, VIEW.width - 60);
      }
    }
    updateParticles(state, dt);
    return;
  }
  if (state.phase !== 'playing' || state.paused) return;

  const ship = state.ship;

  // --- combo clock ---
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 0;
      state.mult = 1;
    }
  }

  // --- power-up timers ---
  for (const k of Object.keys(state.timers)) {
    if (state.timers[k] > 0) state.timers[k] -= dt;
  }
  if (ship.invuln > 0) ship.invuln -= dt;

  // --- steering ---
  if (input && ship.alive) {
    if (input.mouse) {
      const dx = input.mx - ship.x;
      const dy = input.my - ship.y;
      ship.vx = Math.max(-SHIP.maxSpeed, Math.min(SHIP.maxSpeed, dx * 7));
      ship.vy = Math.max(-SHIP.maxSpeed, Math.min(SHIP.maxSpeed, dy * 7));
    } else {
      ship.vx += input.mx * SHIP.accel * dt;
      ship.vy += input.my * SHIP.accel * dt;
      const damp = Math.exp(-SHIP.drag * dt);
      ship.vx *= damp;
      ship.vy *= damp;
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > SHIP.maxSpeed) {
        ship.vx = (ship.vx / sp) * SHIP.maxSpeed;
        ship.vy = (ship.vy / sp) * SHIP.maxSpeed;
      }
    }
    ship.x = Math.max(20, Math.min(VIEW.width - 20, ship.x + ship.vx * dt));
    ship.y = Math.max(40, Math.min(VIEW.height - 24, ship.y + ship.vy * dt));
  }

  // --- firing ---
  ship.fireTimer -= dt;
  if (input && input.fire && ship.alive && ship.fireTimer <= 0) {
    firePlayer(state, audio);
    ship.fireTimer = state.timers.rapid > 0
      ? SHIP.rapidFireInterval
      : SHIP.fireInterval;
  }

  // --- wave flow ---
  if (state.waveState === 'spawning') {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      if (state.spawnQueue.length > 0) {
        const next = state.spawnQueue.shift();
        spawnDrone(state, next.kind, next.scale);
        state.spawnTimer = 0.45;
      } else {
        state.waveState = 'fighting';
      }
    }
  } else if (state.waveState === 'fighting') {
    if (state.enemies.length === 0 && !state.boss) {
      state.waveState = 'clear';
      state.clearTimer = 1.6;
      state.waveBonus = SCORE.waveClear * state.wave;
      state.score += state.waveBonus;
      floater(state, VIEW.width / 2, VIEW.height / 2 - 40, `WAVE ${state.wave} CLEAR  +${state.waveBonus}`, '#ffd166');
      if (audio) audio.waveClear();
    }
  } else if (state.waveState === 'clear') {
    state.clearTimer -= dt;
    if (state.clearTimer <= 0) {
      state.waveState = 'intermission';
      state.clearTimer = 1.0;
    }
  } else if (state.waveState === 'intermission') {
    state.clearTimer -= dt;
    if (state.clearTimer <= 0) nextWave(state);
  }

  // --- drones ---
  for (const e of state.enemies) {
    e.t += dt;
    e.sway += e.swaySpeed * dt;
    if (e.kind === 'mite') {
      e.y += e.speed * dt;
      e.x += Math.sin(e.sway) * 34 * dt;
      // Mites lean toward the ship: an idle ship gets rammed.
      e.x += Math.sign(ship.x - e.x) * 26 * dt;
    } else if (e.kind === 'weaver') {
      e.y += e.speed * 0.7 * dt;
      e.x += Math.sin(e.sway) * 150 * dt;
    } else if (e.kind === 'gunner') {
      if (e.y < e.hoverY) e.y += e.speed * dt;
      else e.x += Math.sin(e.sway) * 55 * dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 0 && ship.alive) {
        enemyShoot(state, e);
        e.fireTimer = e.fireEvery;
      }
    } else if (e.kind === 'brute') {
      if (e.y < e.hoverY + 60) e.y += e.speed * dt;
      else e.x += Math.sin(e.sway * 0.6) * 30 * dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.y > 0 && ship.alive) {
        enemyShoot(state, e);
        e.fireTimer = e.fireEvery;
      }
    }
    // A drone that slips past the bottom circles back to the top: the
    // pressure never lets up, and the wave only ends when all are down.
    if (e.y > VIEW.height + 50) {
      e.y = -40;
      e.x = range(state.rng, 50, VIEW.width - 50);
    }
    e.x = Math.max(20, Math.min(VIEW.width - 20, e.x));
  }

  // --- boss ---
  const boss = state.boss;
  if (boss) {
    boss.t += dt;
    if (!boss.entered) {
      boss.y += 130 * dt;
      if (boss.y >= 170) {
        boss.y = 170;
        boss.entered = true;
        if (audio) audio.bossWarn();
      }
    } else {
      boss.x = VIEW.width / 2 + Math.sin(boss.t * 0.55) * 380;
      boss.y = 170 + Math.sin(boss.t * 1.15) * 55;
      boss.ringTimer -= dt;
      if (boss.ringTimer <= 0) {
        bossRing(state);
        boss.ringTimer = BOSS.ringInterval;
      }
      boss.summonTimer -= dt;
      if (boss.summonTimer <= 0) {
        boss.summonTimer = BOSS.summonInterval;
        if (state.enemies.length < 4) {
          spawnDrone(state, 'mite', waveScaling(state.wave));
          spawnDrone(state, 'mite', waveScaling(state.wave));
        }
      }
    }
  }

  // --- player bullets ---
  for (const b of state.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  state.bullets = state.bullets.filter(
    (b) => b.y > -20 && b.y < VIEW.height + 20 && b.x > -20 && b.x < VIEW.width + 20,
  );

  // --- enemy bullets ---
  for (const b of state.enemyBullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  state.enemyBullets = state.enemyBullets.filter(
    (b) => b.y > -30 && b.y < VIEW.height + 30 && b.x > -30 && b.x < VIEW.width + 30,
  );

  // --- bullet vs drone / boss ---
  for (const b of state.bullets) {
    let spent = false;
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      const rr = e.r + b.r;
      if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
        e.hp -= b.dmg;
        burst(state, b.x, b.y, e.glow, 3, 140);
        spent = true;
        if (e.hp <= 0) {
          killDrone(state, e, audio);
          state.enemies.splice(i, 1);
        }
        break;
      }
    }
    if (spent) {
      b.dead = true;
      continue;
    }
    if (state.boss && state.boss.entered) {
      const bossNow = state.boss;
      const rr = bossNow.r + b.r;
      if (dist2(b.x, b.y, bossNow.x, bossNow.y) < rr * rr) {
        bossNow.hp -= b.dmg;
        burst(state, b.x, b.y, BOSS.glow, 3, 160);
        b.dead = true;
        if (bossNow.hp <= 0) killBoss(state, audio);
      }
    }
  }
  state.bullets = state.bullets.filter((b) => !b.dead);

  // Bomb damage can finish drones off between frames.
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    if (state.enemies[i].hp <= 0) {
      killDrone(state, state.enemies[i], audio);
      state.enemies.splice(i, 1);
    }
  }
  if (boss && boss.hp <= 0) killBoss(state, audio);

  // --- salvage and power-ups ---
  const magnetOn = state.timers.magnet > 0;
  for (const p of state.pickups) {
    if (magnetOn || (p.kind === 'gem' && dist2(p.x, p.y, ship.x, ship.y) < 100 * 100)) {
      const dx = ship.x - p.x;
      const dy = ship.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const pull = magnetOn ? 620 : 260;
      p.vx += (dx / d) * pull * dt;
      p.vy += (dy / d) * pull * dt;
    } else {
      p.vy += 26 * dt;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  state.pickups = state.pickups.filter((p) => p.y < VIEW.height + 30);
  if (ship.alive) {
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const p = state.pickups[i];
      const rr = p.r + 24;
      if (dist2(p.x, p.y, ship.x, ship.y) < rr * rr) {
        if (p.kind === 'gem') {
          addScore(state, GEM_SCORE, p.x, p.y);
          if (audio) audio.gem();
        } else {
          applyPowerup(state, p.power);
          floater(state, ship.x, ship.y - 34, powerLabel(p.power), '#ffd166');
          if (audio) audio.powerup();
        }
        state.pickups.splice(i, 1);
      }
    }
  }

  // --- collisions with the ship ---
  if (ship.alive && ship.invuln <= 0) {
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      const rr = e.r + SHIP.radius - 4;
      if (dist2(e.x, e.y, ship.x, ship.y) < rr * rr) {
        e.hp -= 3;
        if (e.hp <= 0) {
          killDrone(state, e, audio);
          state.enemies.splice(i, 1);
        }
        hurtPlayer(state, audio);
        break;
      }
    }
    if (ship.alive) {
      for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
        const b = state.enemyBullets[i];
        const rr = b.r + SHIP.radius - 4;
        if (dist2(b.x, b.y, ship.x, ship.y) < rr * rr) {
          state.enemyBullets.splice(i, 1);
          hurtPlayer(state, audio);
          break;
        }
      }
    }
    if (state.boss && state.boss.entered && ship.alive) {
      const rr = state.boss.r + SHIP.radius - 6;
      if (dist2(state.boss.x, state.boss.y, ship.x, ship.y) < rr * rr) {
        hurtPlayer(state, audio);
      }
    }
  }

  updateParticles(state, dt);
  if (audio) audio.music(dt, state.phase === 'playing' && !state.paused);
}

function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark') {
      p.vx *= Math.exp(-2.2 * dt);
      p.vy *= Math.exp(-2.2 * dt);
    }
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

export function powerLabel(power) {
  switch (power) {
    case 'triple': return 'TRIPLE SHOT';
    case 'rapid': return 'RAPID FIRE';
    case 'shield': return 'SHIELD';
    case 'magnet': return 'MAGNET';
    case 'bomb': return '+1 BOMB';
    default: return power.toUpperCase();
  }
}

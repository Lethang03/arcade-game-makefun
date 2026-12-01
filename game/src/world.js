// NOVA DRIFT world: pure simulation, no drawing and no browser in it.
// The player ship, drone waves, the Void Maw boss, bullets, salvage,
// power-ups, combos and bombs. step() advances one fixed step and returns
// event flags, so the caller can react (sounds, shake) without the world
// knowing about screens or audio.
import { CANVAS, COMBO, DROP_CHANCE, ENEMIES, FIELD, PLAYER, POWERUPS, STAR_COUNT, WAVES } from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_WAVE_CLEAR = 'clear';
export const PHASE_OVER = 'over';

// Event flags returned by step() — bitmask, several can fire in one step.
export const EVENT_KILL = 1;
export const EVENT_HIT = 2;
export const EVENT_COIN = 4;
export const EVENT_OVER = 8;
export const EVENT_POWER = 16;
export const EVENT_WAVE = 32;
export const EVENT_BOSS = 64;
export const EVENT_BOMB = 128;

const TAU = Math.PI * 2;

function distSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createGame(random) {
  const stars = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      x: random() * CANVAS.width,
      y: random() * CANVAS.height,
      s: 0.4 + random() * 1.6,
      v: 12 + random() * 55,
    });
  }

  const game = {
    phase: PHASE_TITLE,
    player: { x: CANVAS.width / 2, y: 500, vx: 0, vy: 0, radius: PLAYER.radius, invulnerable: 0, fireTimer: 0, alive: true },
    enemies: [],
    bullets: [],
    particles: [],
    pickups: [],
    score: 0,
    best: 0,
    lives: PLAYER.lives,
    bombs: PLAYER.bombs,
    wave: 1,
    combo: 0,
    comboTimer: 0,
    mult: 1,
    kills: 0,
    waveQueue: [],
    spawnTimer: 0,
    waveTimer: 0,
    boss: null,
    shake: 0,
    flash: 0,
    banner: '',
    bannerTimer: 0,
    power: { spread: 0, rapid: 0, shield: 0, magnet: 0 },
    powerMsg: '',
    powerMsgTimer: 0,
    elapsed: 0,
    time: 0,
    finalScore: 0,
  };

  function reset() {
    game.phase = PHASE_TITLE;
    const p = game.player;
    p.x = CANVAS.width / 2; p.y = 500; p.vx = 0; p.vy = 0;
    p.invulnerable = 0; p.fireTimer = 0; p.alive = true;
    game.enemies = []; game.bullets = []; game.particles = []; game.pickups = [];
    game.score = 0; game.lives = PLAYER.lives; game.bombs = PLAYER.bombs;
    game.wave = 1; game.combo = 0; game.comboTimer = 0; game.mult = 1; game.kills = 0;
    game.waveQueue = []; game.spawnTimer = 0; game.waveTimer = 0; game.boss = null;
    game.shake = 0; game.flash = 0; game.banner = ''; game.bannerTimer = 0;
    game.power = { spread: 0, rapid: 0, shield: 0, magnet: 0 };
    game.powerMsg = ''; game.powerMsgTimer = 0;
    game.elapsed = 0; game.time = 0; game.finalScore = 0;
  }

  function startRun() {
    reset();
    game.phase = PHASE_PLAY;
    startWave(1);
  }

  function startWave(n) {
    game.wave = n;
    game.waveQueue = WAVES.comp(n);
    // Shuffle the queue so the wave never arrives in type order.
    for (let i = game.waveQueue.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const tmp = game.waveQueue[i];
      game.waveQueue[i] = game.waveQueue[j];
      game.waveQueue[j] = tmp;
    }
    game.spawnTimer = 0.6;
    game.waveTimer = 0;
    const isBoss = n % WAVES.bossEvery === 0;
    game.banner = isBoss ? `WAVE ${n} — THE VOID MAW` : `WAVE ${n}`;
    game.bannerTimer = 2.2;
    if (isBoss) spawnBoss();
    return isBoss;
  }

  function waveSpeedMul() {
    return 1 + WAVES.speedPerWave * (game.wave - 1);
  }

  function spawnEnemy(type) {
    const def = ENEMIES[type];
    const hpBonus = type === 'tank' ? Math.floor((game.wave - 1) / 4) : 0;
    const e = {
      active: true,
      type,
      x: 40 + random() * (CANVAS.width - 80),
      y: -30,
      vx: 0,
      vy: def.speed * waveSpeedMul(),
      radius: def.radius,
      hp: def.hp + hpBonus,
      maxHp: def.hp + hpBonus,
      score: def.score,
      color: def.color,
      shape: def.shape,
      shootTimer: def.shootEvery > 0 ? 1 + random() * 1.5 : 0,
      t: random() * TAU,
      baseX: 0,
      entered: false,
    };
    e.baseX = e.x;
    game.enemies.push(e);
    return e;
  }

  function spawnBoss() {
    const def = ENEMIES.boss;
    const hp = def.hp + game.wave * 4;
    const boss = {
      active: true, type: 'boss',
      x: CANVAS.width / 2, y: -70, vx: 60, vy: 30,
      radius: def.radius, hp, maxHp: hp,
      score: def.score, color: def.color, shape: 'boss',
      shootTimer: 1.5, t: 0, entered: false, baseX: CANVAS.width / 2,
    };
    game.enemies.push(boss);
    game.boss = boss;
    return boss;
  }

  function spawnBullet(x, y, vx, vy, enemy) {
    game.bullets.push({ active: true, x, y, vx, vy, enemy, radius: enemy ? 5 : 4 });
  }

  function firePlayer() {
    const p = game.player;
    const angles = game.power.spread > 0 ? [-0.16, 0, 0.16] : [0];
    for (const a of angles) {
      const sp = PLAYER.bulletSpeed;
      spawnBullet(p.x, p.y - 18, Math.sin(a) * sp, -Math.cos(a) * sp, false);
    }
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = random() * TAU;
      const s = speed * (0.3 + random() * 0.7);
      game.particles.push({
        x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.4 + random() * 0.5, max: 0.9,
        color, size: 2 + random() * 3,
      });
    }
  }

  function dropPickup(x, y) {
    if (random() > DROP_CHANCE) return;
    const kinds = ['salvage', 'salvage', 'salvage', 'spread', 'rapid', 'shield', 'bomb', 'magnet'];
    const kind = kinds[Math.floor(random() * kinds.length)];
    game.pickups.push({ active: true, kind, x, y, vy: 70, t: 0, radius: 11 });
  }

  function addScore(base) {
    game.score += base * game.mult;
  }

  function awardKill(e) {
    game.kills += 1;
    game.combo += 1;
    game.comboTimer = COMBO.window;
    game.mult = Math.min(COMBO.maxMult, 1 + Math.floor(game.combo / 4));
    addScore(e.score);
    burst(e.x, e.y, e.color, e.type === 'boss' ? 60 : 16, 220);
    dropPickup(e.x, e.y);
    if (e.type === 'boss') {
      game.boss = null;
      game.shake = 14;
      game.flash = 0.5;
      game.bombs = Math.min(5, game.bombs + 1);
    }
  }

  // Damage the player through the one real hit path (collision or staging).
  function hurtPlayer() {
    const p = game.player;
    if (p.invulnerable > 0 || game.phase !== PHASE_PLAY) return EVENT_HIT;
    if (game.power.shield > 0) {
      game.power.shield = 0;
      p.invulnerable = 1.2;
      burst(p.x, p.y, '#7dff8a', 24, 260);
      game.shake = 6;
      return EVENT_HIT;
    }
    game.lives -= 1;
    game.combo = 0; game.mult = 1; game.comboTimer = 0;
    game.power.spread = 0; game.power.rapid = 0; game.power.magnet = 0;
    p.invulnerable = PLAYER.invulnerable;
    game.shake = 12;
    game.flash = 0.35;
    burst(p.x, p.y, '#4de3ff', 30, 300);
    if (game.lives <= 0) {
      game.phase = PHASE_OVER;
      game.finalScore = game.score;
      if (game.score > game.best) game.best = game.score;
      p.alive = false;
      burst(p.x, p.y, '#4de3ff', 60, 380);
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function useBomb() {
    if (game.bombs <= 0 || game.phase !== PHASE_PLAY) return 0;
    game.bombs -= 1;
    game.flash = 0.6;
    game.shake = 16;
    for (const e of game.enemies) {
      if (!e.active || e.type === 'boss') continue;
      e.hp = 0;
    }
    // The boss takes heavy damage instead of dying outright.
    if (game.boss && game.boss.active) game.boss.hp -= 20;
    for (const b of game.bullets) if (b.enemy) b.active = false;
    burst(game.player.x, game.player.y, '#ffe14d', 50, 420);
    return EVENT_BOMB;
  }

  function applyPower(kind) {
    if (kind === 'bomb') {
      game.bombs = Math.min(5, game.bombs + 1);
    } else if (POWERUPS[kind]) {
      game.power[kind] = POWERUPS[kind].dur;
    }
    game.powerMsg = POWERUPS[kind] ? POWERUPS[kind].label : 'SALVAGE';
    game.powerMsgTimer = 1.6;
  }

  function stepPlay(dt, input) {
    let events = 0;
    const p = game.player;
    game.time += dt;
    game.elapsed += dt;
    if (game.bannerTimer > 0) game.bannerTimer -= dt;
    if (game.powerMsgTimer > 0) game.powerMsgTimer -= dt;
    if (game.flash > 0) game.flash -= dt;
    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);
    if (game.comboTimer > 0) {
      game.comboTimer -= dt;
      if (game.comboTimer <= 0) { game.combo = 0; game.mult = 1; }
    }
    for (const k of Object.keys(game.power)) {
      if (game.power[k] > 0) game.power[k] -= dt;
    }

    // --- Ship movement: thrust + drag, clamped to the field. ---
    const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    p.vx += ax * PLAYER.accel * dt;
    p.vy += ay * PLAYER.accel * dt;
    p.vx -= p.vx * PLAYER.drag * dt;
    p.vy -= p.vy * PLAYER.drag * dt;
    p.x = Math.min(FIELD.right, Math.max(FIELD.left, p.x + p.vx * dt));
    p.y = Math.min(FIELD.bottom, Math.max(FIELD.top, p.y + p.vy * dt));
    if (p.invulnerable > 0) p.invulnerable -= dt;

    // --- Firing. ---
    p.fireTimer -= dt;
    if (input.fire && p.fireTimer <= 0) {
      firePlayer();
      p.fireTimer = game.power.rapid > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
    }
    if (input.bombEdge) {
      events |= useBomb();
      input.consumeBomb();
    }

    // --- Spawning from the wave queue. ---
    if (game.waveQueue.length > 0) {
      game.spawnTimer -= dt;
      if (game.spawnTimer <= 0) {
        spawnEnemy(game.waveQueue.pop());
        const interval = Math.max(
          WAVES.minSpawnInterval,
          WAVES.spawnInterval * Math.pow(WAVES.intervalScale, game.wave - 1),
        );
        game.spawnTimer = interval * (0.7 + random() * 0.6);
      }
    }

    // --- Enemies: move, weave, shoot, ram. ---
    for (const e of game.enemies) {
      if (!e.active) continue;
      e.t += dt;
      if (e.type === 'boss') {
        if (!e.entered) {
          e.y += e.vy * dt;
          if (e.y >= 110) e.entered = true;
        } else {
          e.x += e.vx * dt;
          if (e.x < 90 || e.x > CANVAS.width - 90) e.vx = -e.vx;
          e.y = 110 + Math.sin(e.t * 0.8) * 24;
        }
      } else {
        e.y += e.vy * dt;
        if (e.type === 'dart') { e.x += Math.sin(e.t * 3) * 40 * dt; e.vy += 30 * dt; }
        if (e.type === 'weaver') e.x = e.baseX + Math.sin(e.t * 2.2) * 90;
        if (e.type === 'drone') e.x = e.baseX + Math.sin(e.t * 1.4) * 40;
        if (e.y > CANVAS.height + 40) { e.active = false; continue; }
      }
      if (e.y > 0) e.entered = true;
      const def = ENEMIES[e.type];
      if (def.shootEvery > 0 && e.y > 0) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = def.shootEvery * (0.8 + random() * 0.5);
          if (e.type === 'boss') {
            // Radial burst, then one aimed shot at the ship.
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * TAU + e.t;
              spawnBullet(e.x, e.y + 20, Math.cos(a) * def.bulletSpeed, Math.sin(a) * def.bulletSpeed, true);
            }
            const dx = p.x - e.x;
            const dy = p.y - e.y;
            const d = Math.hypot(dx, dy) || 1;
            spawnBullet(e.x, e.y + 20, (dx / d) * def.bulletSpeed * 1.3, (dy / d) * def.bulletSpeed * 1.3, true);
          } else {
            const dx = p.x - e.x;
            const dy = p.y - e.y;
            const d = Math.hypot(dx, dy) || 1;
            spawnBullet(e.x, e.y + e.radius * 0.5, (dx / d) * def.bulletSpeed, (dy / d) * def.bulletSpeed, true);
          }
        }
      }
      // Ram the player.
      if (p.alive && distSq(e.x, e.y, p.x, p.y) < (e.radius + p.radius) * (e.radius + p.radius)) {
        if (e.type !== 'boss') e.active = false;
        events |= hurtPlayer();
        if (game.phase !== PHASE_PLAY) break;
      }
    }

    // --- Bullets: move, collide. ---
    for (const b of game.bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -20 || b.x > CANVAS.width + 20 || b.y < -20 || b.y > CANVAS.height + 20) {
        b.active = false;
        continue;
      }
      if (!b.enemy) {
        for (const e of game.enemies) {
          if (!e.active) continue;
          if (distSq(b.x, b.y, e.x, e.y) < (e.radius + b.radius) * (e.radius + b.radius)) {
            b.active = false;
            e.hp -= 1;
            burst(b.x, b.y, '#9df2ff', 4, 120);
            if (e.hp <= 0) {
              e.active = false;
              awardKill(e);
              events |= EVENT_KILL;
            }
            break;
          }
        }
      } else if (p.alive && distSq(b.x, b.y, p.x, p.y) < (p.radius + b.radius - 2) * (p.radius + b.radius - 2)) {
        b.active = false;
        events |= hurtPlayer();
        if (game.phase !== PHASE_PLAY) break;
      }
    }

    // --- Pickups: drift down, magnet pull, collect. ---
    for (const pk of game.pickups) {
      if (!pk.active) continue;
      pk.t += dt;
      if (game.power.magnet > 0) {
        const dx = p.x - pk.x;
        const dy = p.y - pk.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 260) {
          pk.x += (dx / d) * 320 * dt;
          pk.y += (dy / d) * 320 * dt;
        } else {
          pk.y += pk.vy * dt;
        }
      } else {
        pk.y += pk.vy * dt;
      }
      pk.x += Math.sin(pk.t * 3) * 12 * dt;
      if (pk.y > CANVAS.height + 20) { pk.active = false; continue; }
      if (p.alive && distSq(pk.x, pk.y, p.x, p.y) < (pk.radius + p.radius) * (pk.radius + p.radius)) {
        pk.active = false;
        if (pk.kind === 'salvage') {
          addScore(COMBO.salvage);
          events |= EVENT_COIN;
          burst(pk.x, pk.y, '#4de3ff', 8, 140);
        } else {
          applyPower(pk.kind);
          events |= EVENT_POWER;
          burst(pk.x, pk.y, POWERUPS[pk.kind].color, 14, 180);
        }
      }
    }

    // --- Particles and dead-entity cleanup. ---
    for (const pt of game.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 1 - 2 * dt;
      pt.vy *= 1 - 2 * dt;
    }
    game.particles = game.particles.filter((pt) => pt.life > 0);
    game.enemies = game.enemies.filter((e) => e.active);
    game.bullets = game.bullets.filter((b) => b.active);
    game.pickups = game.pickups.filter((pk) => pk.active);

    // --- Wave clear: bonus, then a breather before the next wave. ---
    if (game.waveQueue.length === 0 && game.enemies.length === 0 && game.phase === PHASE_PLAY) {
      const bonus = COMBO.waveBonus * game.wave;
      game.score += bonus;
      game.phase = PHASE_WAVE_CLEAR;
      game.waveTimer = 2.6;
      game.banner = `WAVE ${game.wave} CLEAR  +${bonus}`;
      game.bannerTimer = 2.6;
      events |= EVENT_WAVE;
    }
    return events;
  }

  function step(dt, input) {
    // The starfield always scrolls — faster in play, slower on menus.
    for (const s of stars) {
      s.y += s.v * dt * (game.phase === PHASE_PLAY ? 1.6 : 0.6);
      if (s.y > CANVAS.height) {
        s.y = -2;
        s.x = random() * CANVAS.width;
      }
    }
    if (game.phase === PHASE_PLAY) return stepPlay(dt, input);
    if (game.phase === PHASE_WAVE_CLEAR) {
      game.waveTimer -= dt;
      if (game.bannerTimer > 0) game.bannerTimer -= dt;
      for (const pt of game.particles) {
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }
      game.particles = game.particles.filter((pt) => pt.life > 0);
      if (game.waveTimer <= 0) {
        game.phase = PHASE_PLAY;
        if (startWave(game.wave + 1)) return EVENT_BOSS;
      }
      return 0;
    }
    return 0;
  }

  reset();
  return { game, stars, reset, startRun, startWave, step, hurtPlayer, useBomb };
}

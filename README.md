# NOVA DRIFT — Salvage Run

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Lethang03/arcade-game-makefun/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Lethang03/arcade-game-makefun/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**NOVA DRIFT** is an original neon arcade space shooter: you fly the salvage
ship **Kestrel** through waves of void drones, chain kills into combos worth
up to **x8**, grab salvage gems and power-ups, and break the **Void Maw** —
a spiked boss with a radial bullet storm — every 5th wave. Three lives,
two bombs, one high score to chase.

## How to play

- **Move** — WASD or arrow keys (free flight, with thrust and drift)
- **Fire** — hold SPACE / Z / J
- **Bomb** — X clears every drone on screen (bosses take 20 damage); you start with 2
- **Pause** — P · **Mute** — M · **Restart** — R · **Menus** — click the on-screen buttons or press ENTER

## The game

- **One rule in ten seconds, a hundred rounds to master.** Kill drones,
  don't get hit: every 4 kills in a row raises your score multiplier, and
  one hit resets it to x1 — so the scoring system pays for risk.
- **Escalating waves.** Each wave spawns more and faster drones, darts,
  weavers and tanks; wave 5, 10, 15… bring the Void Maw boss with its own
  HP bar. Wave-clear bonus: 100 × wave number.
- **Power-ups** dropped by kills: TRIPLE SHOT, RAPID FIRE, SHIELD (eats
  one hit), MAGNET (pulls salvage to you), +1 BOMB. Salvage gems are worth
  25 × your multiplier.
- **Feel** — screen shake and flash on hits and bombs, hit particles,
  invulnerability blink after a hit, a combo bar that drains in real time,
  and a wave banner every time the field changes.
- **Win/lose** — survive as many waves as you can; the run ends at 0 lives
  with a GAME OVER screen showing final score, wave reached, drones down,
  best score and a NEW BEST badge, plus instant rematch (R or one click).
- All art is drawn in code with canvas vector shapes (no images) and all
  sounds are synthesized live with WebAudio (lasers, explosions, pickups,
  wave horns — no audio files). No network requests: the game runs fully
  offline from its own files. Your best score is saved locally.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome. No build step: `game/`
is plain static files.

## Layout

- `game/index.html`, `game/style.css` — page and frame
- `game/src/config.js` — tuning numbers, enemy table and wave composition
- `game/src/random.js` — seeded RNG so screenshot scenes replay identically
- `game/src/input.js` — keyboard/mouse, scripted input and the autopilot
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/world.js` — the game: ship, waves, enemies, boss, bullets, combos, power-ups
- `game/src/render.js` — all canvas drawing: neon ships, HUD, title and game-over screens
- `game/src/shots.js` — screenshot staging (plays the real game with the autopilot)
- `game/src/main.js` — game loop and screen state machine
- `main.ts` — the make.fun entrypoint: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json`
- `screenshots/` — real renders of the game: title, mid-wave combat, boss fight, game over

---

<sub>Entered on [make.fun](https://make.fun/?ref=15dh68ty&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>

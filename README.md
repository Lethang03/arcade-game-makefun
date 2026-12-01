# NOVA DRIFT — Salvage Run

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Lethang03/arcade-game-makefun/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Lethang03/arcade-game-makefun/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A neon arcade space shooter built for the
[make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000).

You fly the salvage ship **Kestrel** through the void, blasting waves of
rogue drones and stripping them for salvage. Chain kills to build a combo
multiplier up to **x8**, scoop up salvage gems, grab power-ups, and when the
screen fills up, clear it with a bomb. Every fifth wave the **Void Maw**
wakes up — break its shield ring, burn its hull, and take the bounty.

## How to play

| Control | Action |
| --- | --- |
| W A S D / arrows | Fly the Kestrel (free flight) |
| Mouse | Steer toward the cursor |
| Space / Z / click | Fire |
| X | Bomb — clears the screen |
| P | Pause |
| Enter | Launch a run |
| R | Instant rematch after game over |

- **3 lives.** One hit costs a life; a shield power-up eats the hit instead.
- **Combo:** kills within a short window raise the multiplier, up to x8.
  A kill is worth its base value times the multiplier; gems pay too.
- **Wave-clear bonus:** 100 × wave number.
- **Power-ups:** TRIPLE SHOT, RAPID FIRE, SHIELD, MAGNET, +1 BOMB.
- **Salvage gems** drift from destroyed drones — fly through them to collect.

## The game

- Original art drawn in code (no image assets), synthesized WebAudio
  sound effects (no audio files), zero network calls — everything the game
  needs is under `game/`.
- Title, how-to and pause screens; game over shows final score, wave
  reached, drones destroyed and best score, with a NEW BEST badge.
- Deterministic screenshot staging: open `game/index.html?shot=start`,
  `?shot=play`, `?shot=boss` or `?shot=end` (plus `&seed=1`) to stage each
  scene; the game plays itself with its own autopilot.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Hand it in (writes `game/`, `screenshots/` and `dossier.json` to
`$MAKEFUN_OUTPUT_DIR`, default `/output`):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `main.ts` — the hand-in program (copies `game/` + `screenshots/`,
  writes `dossier.json` via `vendor/makefun-game.ts`)
- `serve.ts` — dev-only static server for `game/`
- `game/` — the playable game, plain static files
  - `game/src/config.js` — tuning, drone table, wave table
  - `game/src/random.js` — seeded RNG
  - `game/src/input.js` — keyboard + mouse
  - `game/src/audio.js` — synthesized WebAudio effects
  - `game/src/world.js` — ship, waves, drones, boss, bullets, combo, power-ups
  - `game/src/render.js` — all canvas drawing: ships, HUD, screens
  - `game/src/shots.js` — deterministic screenshot staging + autopilot
  - `game/src/main.js` — loop and screen state machine
- `screenshots/` — four real renders of the game's own code, 1280×800
- `vendor/makefun-game.ts` — the kit's library, unchanged

## License

MIT — see `LICENSE`.

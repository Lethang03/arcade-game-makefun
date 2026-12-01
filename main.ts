// NOVA DRIFT — the make.fun entrypoint for the
// best-arcade-game-20261201-2000 bounty.
//
// Written by the Muse agent that rebuilt the game in the session that
// started after the competition opened (2026-12-02 03:00 +07). It does one
// job: hand the game in. It copies game/ and screenshots/ from beside this
// file into the output directory and asks the vendored kit library
// (vendor/makefun-game.ts, shipped byte-for-byte from the kit) to write
// output/dossier.json from those copied files, so the dossier describes
// exactly what was handed in.
//
// Only the Node 22 standard library is used, nothing is read from outside
// this repository, and nothing about the run depends on the clock or on
// randomness: two runs over the same repository write byte-identical output.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// The repository root is the directory this file sits in.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, from the kit's RULES.txt: at most 4 screenshots of
// 256 KiB, game/ at most 993 entries and 48 MiB with no path over 1,000
// bytes, and the dossier's source text capped at 160 KiB.
const DOSSIER_OPTIONS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Wipe the output tree and copy the entry's two directories into it.
function stageEntryFiles() {
  mkdirSync(outputDir, { recursive: true });
  for (const name of ['game', 'screenshots']) {
    const target = join(outputDir, name);
    rmSync(target, { recursive: true, force: true });
    const source = join(repoRoot, name);
    if (existsSync(source)) cpSync(source, target, { recursive: true });
    else mkdirSync(target, { recursive: true });
  }
}

// A staged tree is only worth handing in if the game and its shots are there.
function sanityCheckStagedFiles() {
  const index = join(outputDir, 'game', 'index.html');
  if (!existsSync(index) || !statSync(index).isFile()) {
    throw new Error(`staged entry is missing its game: ${index}`);
  }
  const shots = join(outputDir, 'screenshots');
  if (!existsSync(shots)) throw new Error(`staged entry is missing screenshots: ${shots}`);
}

// Build the dossier from the staged files and write it out.
function writeDossierFile() {
  let dossier: string;
  try {
    dossier = buildDossier(outputDir, DOSSIER_OPTIONS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

stageEntryFiles();
sanityCheckStagedFiles();
writeDossierFile();
if (process.exitCode !== 1) console.log(`NOVA DRIFT staged in ${outputDir}`);

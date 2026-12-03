// Senja Circuit v3 — the entry program (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json with the vendored make.fun
// library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// Clear the trees first: copying over a stale /output would keep files
// this entry no longer holds (a removed screenshot, a renamed module),
// and the dossier would hand in the stale copy alongside the fresh one.
rmSync(join(out, 'game'), { recursive: true, force: true });
rmSync(join(out, 'screenshots'), { recursive: true, force: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(listProblems(out));
  process.exitCode = 1;
}

// A plain-English list of what is wrong with the output directory, so a
// refusal is readable without re-running the gate: missing game/ or
// index.html, a screenshots/ problem, or a file over a cap.
function listProblems(dir: string): string {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  const isDir = (p: string) => {
    try { return lstatSync(p).isDirectory(); } catch { return false; }
  };
  if (!isDir(gameDir)) problems.push('  dossier: game/ is missing or not a directory');
  else if (!existsSync(join(gameDir, 'index.html'))) problems.push('  dossier: game/index.html is missing');
  if (!isDir(shotsDir)) {
    problems.push('  dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) problems.push('  dossier: screenshots/ holds no image');
    if (shots.length > 4) problems.push(`  dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) problems.push(`  dossier cap: screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
  }
  return problems.length > 0 ? problems.join('\n') : '  (no further problem found by this check; see the error above)';
}

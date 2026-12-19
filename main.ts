// Aurora Wing Sortie — hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/: one HTML page and plain ES
// modules, no build step and no network. This program is the courier. It
// copies game/ and screenshots/ from beside this file into the output
// directory and writes dossier.json there with the vendored make.fun
// library, so the judge reads exactly the files that were handed in.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// To play the game instead, run `node serve.ts` and open the printed address.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty. Only text_max_bytes shapes the dossier
// bytes; the rest make the library refuse anything the gate would refuse:
// more than four screenshots or one over 256 KiB, a game tree past 993
// entries or 48 MiB, or a path inside game/ longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(folder: string): void {
  const source = join(entryRoot, folder);
  const target = join(outputDir, folder);
  mkdirSync(target, { recursive: true });
  if (existsSync(source)) cpSync(source, target, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput('game');
copyIntoOutput('screenshots');

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const dossierBytes = Buffer.byteLength(dossier);
  console.log(`Aurora Wing Sortie handed in: game/, screenshots/ and dossier.json (${dossierBytes} bytes) in ${outputDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output to itself, so this message is the local
  // chance to learn which cap was crossed before submitting.
  console.error(`main.ts: no dossier.json written — ${err.message}`);
  process.exitCode = 1;
}

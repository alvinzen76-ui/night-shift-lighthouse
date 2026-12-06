// Entry hand-in script for Night Shift Lighthouse & Lost-and-Found.
// Copies game/ and screenshots/ into the output directory and writes dossier.json.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const ENTRY_DIRS = ['game', 'screenshots'] as const;

/** Replaces dest with a recursive copy of src, skipping if both resolve to the same directory. */
function copyEntryDir(src: string, dest: string): void {
  if (resolve(src) === resolve(dest)) return;
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
}

function main(): void {
  const repoDir: string = dirname(fileURLToPath(import.meta.url));
  const rawOutputDir: string | undefined = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  const outputDir: string = rawOutputDir ? resolve(rawOutputDir) : '/output';

  mkdirSync(outputDir, { recursive: true });
  for (const dir of ENTRY_DIRS) {
    copyEntryDir(join(repoDir, dir), join(outputDir, dir));
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, DOSSIER_CAPS);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`${message}\n`);
    process.exitCode = 1;
    return;
  }

  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

main();

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

/**
 * INKSHIFT competition entrypoint: copies static browser files from game/ and
 * authentic captures from screenshots/ into the grader output directory, then
 * generates /output/dossier.json via the vendored makefun-game library.
 */
function exportEntry(): void {
  const repoRoot = fileURLToPath(new URL('.', import.meta.url));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const gameDest = join(outDir, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  const shotsDest = join(outDir, 'screenshots');

  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), gameDest, { recursive: true });
  mkdirSync(shotsDest, { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, shotsDest, { recursive: true });
  }

  const gateCaps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };

  try {
    const dossierJson = buildDossier(outDir, gateCaps);
    writeFileSync(join(outDir, 'dossier.json'), dossierJson, 'utf8');
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`INKSHIFT dossier error: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

exportEntry();

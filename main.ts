// Token Radar — command-line entry for the token-radar-01 bounty.
// Runs on Node 22 with the standard library only; no third-party code.
//
// Flow: read the sealed snapshot (default /input/snapshot.json, or the
// --input file/directory), score every pre-token protocol through the
// model in lib/model.ts, write the ranked board to /output/board.json,
// copy dashboard/ and screenshots/ into /output, and finish by writing
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// The dashboard is a static page with no framework and no network:
// dashboard/index.html, dashboard/app.css and dashboard/app.js read
// /output/data.js, which this file writes from the same board data.
// It is a starting point, not a finished winner: it covers the
// watchlist, states the model, and gives every protocol a farm plan.
// Change the model, the page or the plan; keep the gate's shape.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { writeFileSync, statSync, readdirSync, readFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSnapshot, buildRadar, boardIssue, dataScript } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));

// The scorer's own caps (reference/gate.json): the text cap shapes the
// bytes, while the other caps refuse outright.
const MAX_TEXT_BYTES = 65_536;
const SHOT_LIMITS = { max: 4, max_bytes: 524_288 };
const SHOT_NAME_RE = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

// Pull the value of `--flag <value>` (or `--flag=<value>`) out of the
// argument list, falling back to `fallback` when the flag is absent.
function flagValue(flag: string, fallback: string): string {
  const argv = process.argv;
  const spot = argv.indexOf(`--${flag}`);
  if (spot >= 0 && spot + 1 < argv.length) {
    return argv[spot + 1]!;
  }
  const equalsForm = argv.find((entry) => entry.startsWith(`--${flag}=`));
  if (equalsForm === undefined) {
    return fallback;
  }
  return equalsForm.slice(flag.length + 3);
}

const inputPath = flagValue('input', '/input');
const snapshotPath = inputPath.endsWith('.json') ? inputPath : join(inputPath, 'snapshot.json');
if (!existsSync(snapshotPath)) {
  process.stderr.write(
    `token radar: no snapshot at ${snapshotPath}: pass --input <snapshot.json|directory> or mount the sealed /input\n`,
  );
  process.exit(2);
}
const outDir = flagValue('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(snapshotPath, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const problem = boardIssue(board, snapshot);
if (problem !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${problem}\n`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(outDir, 'data.js'), dataScript(radar));

// Copy the regular files of one directory into `dest`, skipping names
// that start with a dot, and report the names that were copied.
function copyDirFiles(src: string, dest: string): string[] {
  if (!existsSync(src)) {
    return [];
  }
  mkdirSync(dest, { recursive: true });
  const copied: string[] = [];
  for (const entry of readdirSync(src)) {
    if (entry.startsWith('.')) {
      continue;
    }
    const srcPath = join(src, entry);
    if (!statSync(srcPath).isFile()) {
      continue;
    }
    copyFileSync(srcPath, join(dest, entry));
    copied.push(entry);
  }
  return copied;
}

copyDirFiles(join(repoRoot, 'dashboard'), join(outDir, 'dashboard'));
const shots = copyDirFiles(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
if (shots.length < 3) {
  const plural = shots.length === 1 ? '' : 's';
  process.stderr.write(
    `token radar: screenshots/ holds ${shots.length} image${plural}: hand in 3, the board, a detail view and a filtered view\n`,
  );
  process.exit(1);
}
for (const shot of shots) {
  if (!SHOT_NAME_RE.test(shot)) {
    process.stderr.write(
      `token radar: screenshots/${shot}: a name is letters, digits and . _ -, 1 to 128 characters\n`,
    );
    process.exit(1);
  }
}

// The dossier goes last: the scorer rebuilds it from this /output and
// compares the bytes.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: MAX_TEXT_BYTES,
    screenshots: SHOT_LIMITS,
    dashboard: { max_files: 400, max_bytes: 4_194_304 },
  }),
);

const summaryLine =
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ` +
  `${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n`;
const writtenLine =
  `token radar: wrote ${join(outDir, 'board.json')}, ${join(outDir, 'data.js')}, ` +
  `${join(outDir, 'dashboard')} (3 files), ${join(outDir, 'screenshots')} (${shots.length} images) ` +
  `and ${join(outDir, 'dossier.json')}\n`;
process.stdout.write(summaryLine + writtenLine);

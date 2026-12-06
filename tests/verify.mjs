import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const rootDir = '/Users/vutruonggiang/.gemini/antigravity/scratch/inkshift';

// 1. Test exact classic <script defer> loading order inside a shared browser-like VM context
{
  const html = fs.readFileSync(path.join(rootDir, 'game/index.html'), 'utf8');
  const scriptSrcs = [...html.matchAll(/<script\s+defer\s+src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(scriptSrcs.length >= 9, 'index.html should defer-load all game scripts');

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    URLSearchParams,
    document: { readyState: 'loading', addEventListener: () => {} },
    localStorage: {
      _data: {},
      getItem(k) { return this._data[k] ?? null; },
      setItem(k, v) { this._data[k] = String(v); },
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);

  for (const rel of scriptSrcs) {
    const filePath = path.join(rootDir, 'game', rel);
    const code = fs.readFileSync(filePath, 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  assert.ok(sandbox.INKSHIFT_DICT_DATA, 'Classic script loading must populate INKSHIFT_DICT_DATA');
  assert.ok(sandbox.InkshiftDict && sandbox.InkshiftSolver && sandbox.InkshiftPuzzles, 'Core namespaces missing');
  assert.ok(sandbox.InkshiftGenerator && sandbox.InkshiftEngine && sandbox.InkshiftStorage, 'Gameplay namespaces missing');
}

// 2. Node module checks on the exact same files
globalThis.window = globalThis;
require(path.join(rootDir, 'game/vendor/dictionary.min.js'));
const { createDictionary } = require(path.join(rootDir, 'game/src/dictionary.js'));
const { solveBoard, computeEducationalHint } = require(path.join(rootDir, 'game/src/solver.js'));
const { CHAPTERS, CURATED_PUZZLES } = require(path.join(rootDir, 'game/src/puzzles.js'));
const { generateDailyPuzzle, generateEndlessPuzzle } = require(path.join(rootDir, 'game/src/generator.js'));
const {
  createGameState,
  tryChangeLetter,
  undoMove,
  restartPuzzle,
  requestHint,
  getMedal,
} = require(path.join(rootDir, 'game/src/engine.js'));
const {
  loadStore,
  recordPuzzleCompletion,
  getChapterSummary,
  getOverallSummary,
} = require(path.join(rootDir, 'game/src/storage.js'));

const dict = createDictionary(globalThis.INKSHIFT_DICT_DATA);
assert.equal(CHAPTERS.length, 6, 'Must have 6 distinct chapters');
assert.equal(CURATED_PUZZLES.length, 28, 'Must have 28 curated puzzles');

// 3. Verify every curated puzzle: solvability, commonPar === validPar === par, engine replay, shared letters, undo/restart
for (const p of CURATED_PUZZLES) {
  const rc = solveBoard(p, dict, { commonOnly: true, maxStates: 45000, maxMillis: 400 });
  const rv = solveBoard(p, dict, { commonOnly: false, maxStates: 45000, maxMillis: 400 });
  assert.equal(rc.solvable, true, `Puzzle ${p.id} unsolvable in common set`);
  assert.equal(rv.solvable, true, `Puzzle ${p.id} unsolvable in valid set`);
  assert.equal(rc.par, p.par, `Puzzle ${p.id} commonPar ${rc.par} != ${p.par}`);
  assert.equal(rv.par, p.par, `Puzzle ${p.id} validPar ${rv.par} != ${p.par}`);
  assert.ok(p.budget >= p.par, `Puzzle ${p.id} budget < par`);

  let game = createGameState(p);
  let expectedPivots = 0;
  for (let i = 0; i < rc.moves.length; i++) {
    const m = rc.moves[i];
    if (m.isPivot) expectedPivots++;
    const res = tryChangeLetter(game, m.cellIndex, m.to, dict, 1000 + i * 2000);
    assert.equal(res.ok, true, `Puzzle ${p.id} step ${i} failed`);
    // Verify shared cell updates every word passing through it
    const cell = game.layout.cells[m.cellIndex];
    for (const wIdx of cell.wordIndices) {
      const wSpec = game.layout.words[wIdx];
      const wordStr = wSpec.cellIndices.map((idx) => game.state[idx]).join('');
      assert.ok(dict.isValidWord(wordStr), `Intersecting word ${wordStr} invalid`);
    }
  }
  assert.equal(game.solved, true, `Puzzle ${p.id} should be solved`);
  assert.equal(game.movesUsed, p.par);
  assert.equal(game.pivotShifts, expectedPivots);
  assert.equal(getMedal(game.movesUsed, p.par, p.budget), 'gold');
  assert.equal(getMedal(p.par + 1, p.par, p.budget), 'silver');
  assert.equal(getMedal(p.budget, p.par, p.budget), 'bronze');

  // Verify Undo & Restart
  assert.equal(undoMove(game), true);
  assert.equal(game.solved, false);
  assert.equal(game.movesUsed, p.par - 1);
  game = restartPuzzle(game);
  assert.equal(game.movesUsed, 0);
  assert.equal(game.state, game.layout.startState);
}

// 4. Constrained search proof for all Chapter 3 Mandatory Detours
for (const p of CURATED_PUZZLES.filter((x) => x.chapterId === 3)) {
  const game = createGameState(p);
  const matchingLocked = game.layout.cells.filter((c) => c.start === c.target).map((c) => c.index);
  assert.ok(matchingLocked.length >= 1, `Detour puzzle ${p.id} must have >=1 matching start letter`);
  const rLocked = solveBoard(p, dict, { commonOnly: false, lockedCells: matchingLocked, maxStates: 30000, maxMillis: 300 });
  assert.equal(!rLocked.solvable || rLocked.par > p.par, true, `Detour puzzle ${p.id} failed constrained proof`);
}

// 5. Invalid moves are non-destructive and free, yet recorded in invalidAttempts
{
  const game = createGameState(CURATED_PUZZLES[0]);
  const pivotIdx = game.layout.cells.find((c) => c.isPivot).index;
  const before = game.state;
  const bad = tryChangeLetter(game, pivotIdx, 'I', dict, 5000);
  assert.equal(bad.ok, false);
  assert.equal(game.state, before);
  assert.equal(game.movesUsed, 0);
  assert.equal(game.invalidAttempts, 1);
}

// 6. Two-stage educational hints + bounded execution time (< 250ms)
{
  for (const p of [CURATED_PUZZLES[0], CURATED_PUZZLES[9], CURATED_PUZZLES[14], CURATED_PUZZLES[24]]) {
    const game = createGameState(p);
    const t0 = Date.now();
    const h1 = requestHint(game, dict);
    const dt = Date.now() - t0;
    assert.ok(dt < 250, `Hint on puzzle ${p.id} took ${dt}ms (>= 250ms bound)`);
    assert.equal(h1.found, true);
    assert.equal(h1.exact, false);
    const h2 = requestHint(game, dict);
    assert.equal(h2.found, true);
    assert.equal(h2.exact, true);
    assert.equal(game.hintsUsed, 2);
  }
}

// 7. Daily determinism + Endless generator reliability & latency
{
  const d1 = generateDailyPuzzle('2026-12-05', dict);
  const d2 = generateDailyPuzzle('2026-12-05', dict);
  assert.deepEqual(d1.words, d2.words, 'Daily generation must be deterministic');
  for (let day = 1; day <= 30; day++) {
    const dateStr = `2026-12-${String(day).padStart(2, '0')}`;
    const dp = generateDailyPuzzle(dateStr, dict);
    const rv = solveBoard(dp, dict, { commonOnly: false, maxStates: 15000, maxMillis: 150 });
    assert.equal(rv.solvable, true, `Daily ${dateStr} must be solvable`);
    assert.equal(rv.par, dp.par, `Daily ${dateStr} par accurate`);
  }
  for (let seed = 1; seed <= 20; seed++) {
    const t0 = Date.now();
    const ep = generateEndlessPuzzle(seed, dict);
    assert.ok(Date.now() - t0 < 100, `Endless #${seed} exceeded 100ms`);
    assert.ok(ep.par >= 4 && ep.par <= 7);
  }
  // Safe bounded fallback when dictionary cannot yield generated puzzles
  const emptyDict = createDictionary({ common: 'NOD ROB RAP RAW', extra: '' });
  const fallbackEp = generateEndlessPuzzle(1, emptyDict);
  assert.equal(fallbackEp.isEndless, true);
  assert.equal(fallbackEp.words[0].start, 'NOD');
}

// 8. Storage persistence check
{
  const mem = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = v; } };
  let store = loadStore(mem);
  const g = createGameState(CURATED_PUZZLES[0]);
  const rc = solveBoard(CURATED_PUZZLES[0], dict, { commonOnly: true });
  rc.moves.forEach((m, i) => tryChangeLetter(g, m.cellIndex, m.to, dict, 1000 + i * 1000));
  store = recordPuzzleCompletion(store, g, 'gold', mem);
  const reloaded = loadStore(mem);
  assert.equal(reloaded.puzzles[1].medal, 'gold');
  assert.equal(getChapterSummary(reloaded, 1, CURATED_PUZZLES).solved, 1);
  assert.equal(getOverallSummary(reloaded, CURATED_PUZZLES).gold, 1);
}

// 9. ES module parsing check (make.fun js_parses)
const srcFiles = fs.readdirSync(path.join(rootDir, 'game/src')).filter((f) => f.endsWith('.js'));
for (const f of srcFiles) {
  const code = fs.readFileSync(path.join(rootDir, 'game/src', f), 'utf8');
  new vm.SourceTextModule(code);
}

  // Verify pivot shift feedback metadata for linked-word highlighting
  const p1Game = createGameState(CURATED_PUZZLES[0]);
  tryChangeLetter(p1Game, 0, 'H', dict, 1000);
  tryChangeLetter(p1Game, 4, 'X', dict, 2000);
  const pivotRes = tryChangeLetter(p1Game, 1, 'I', dict, 3000);
  assert.equal(pivotRes.ok, true);
  assert.equal(pivotRes.isPivotShift, true);
  assert.equal(p1Game.lastFeedback.wordCount, 2);
  assert.equal(p1Game.lastFeedback.changedFrom, 'A');
  assert.equal(p1Game.lastFeedback.changedTo, 'I');
  assert.equal(p1Game.lastFeedback.affectedCellIndices.length, 5);

  // Verify V3.1 Open Press commissions, exact commonPar === validPar, non-exploitability, and Proof Collection
  const commissions = require(path.join(rootDir, 'game/src/commissions.js'));
  const solverMod = require(path.join(rootDir, 'game/src/solver.js'));
  const { revalidateOpenStore, getOpenCollectionSummary } = require(path.join(rootDir, 'game/src/storage.js'));
  assert.equal(commissions.OPEN_COMMISSIONS.length, 6, 'Must have 6 Open Press commissions');
  for (const comm of commissions.OPEN_COMMISSIONS) {
    const resCommon = commissions.solveOpenCommission(comm, dict, { commonOnly: true });
    const resValid = commissions.solveOpenCommission(comm, dict, { commonOnly: false });
    assert.equal(resCommon.solvable, true, `Commission ${comm.id} must be solvable`);
    assert.equal(resCommon.par, comm.par, `Commission ${comm.id} commonPar ${resCommon.par} != ${comm.par}`);
    assert.equal(resValid.par, comm.par, `Commission ${comm.id} validPar ${resValid.par} != ${comm.par}`);
    assert.ok(resCommon.distinctDestinations >= 10, `Commission ${comm.id} must offer >= 10 distinct destinations`);
  }

  // Verify non-exploitability: toggling 1 pivot on OP-5 must NOT satisfy minPivots=2, and reverting pivot decrements changedPivots
  {
    const op5 = commissions.OPEN_COMMISSIONS.find((c) => c.id === 'OP-5');
    const g = createGameState(op5);
    assert.equal(g.openEval.changedPivots, 0);
    // Pivot idx 4 is 'P' in TOP/PRY -> 'T' (TOT/TRY)
    const r1 = tryChangeLetter(g, 4, 'T', dict, 1000);
    assert.equal(r1.ok, true);
    assert.equal(g.openEval.changedPivots, 1);
    assert.equal(g.openEval.pivotsOk, false);
    // Revert same pivot back to 'P' -> changedPivots must drop back to 0!
    const r2 = tryChangeLetter(g, 4, 'P', dict, 2000);
    assert.equal(r2.ok, true);
    assert.equal(g.openEval.changedPivots, 0);
    assert.equal(g.openEval.pivotsOk, false);
  }

  // Verify Open Press play + multi-route discovery tracking + Proof Collection + legacy revalidation
  {
    const mem = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = v; } };
    let st = loadStore(mem);
    let opGame = createGameState(commissions.OPEN_COMMISSIONS[0]);
    assert.equal(opGame.isOpen, true);
    const h1 = requestHint(opGame, dict);
    assert.equal(h1.found, true);
    // Route 1: COW / MOP (pivot idx 1: A->O, idx 2: T->W)
    tryChangeLetter(opGame, 1, 'O', dict, 1000);
    tryChangeLetter(opGame, 2, 'W', dict, 2000);
    assert.equal(opGame.solved, true);
    st = recordPuzzleCompletion(st, opGame, 'gold', mem);
    assert.equal(st.open['OP-1'].discoveredStates.length, 1);
    assert.ok(st.open['OP-1'].proofs[opGame.state]);

    // Route 2: DOG / MOP (pivot idx 1: A->O, idx 0: C->D, idx 2: T->G)
    opGame = createGameState(commissions.OPEN_COMMISSIONS[0]);
    tryChangeLetter(opGame, 1, 'O', dict, 1000);
    tryChangeLetter(opGame, 0, 'D', dict, 2000);
    tryChangeLetter(opGame, 2, 'G', dict, 3000);
    assert.equal(opGame.solved, true);
    st = recordPuzzleCompletion(st, opGame, 'silver', mem);
    assert.equal(st.open['OP-1'].discoveredStates.length, 2);
    assert.equal(getOverallSummary(st, CURATED_PUZZLES).openDiscoveries, 2);

    // Inject invalid legacy OP-6 state and verify revalidateOpenStore quarantines it
    st.open['OP-6'] = { bestMoves: 4, medal: 'gold', discoveredStates: ['INVALID99'], discoveredWords: ['COT × WHY × CAW × TRY'] };
    revalidateOpenStore(st, commissions.OPEN_COMMISSIONS, solverMod, commissions.evaluateOpenBoard, mem);
    assert.equal(st.open['OP-6'], undefined);
    const col = getOpenCollectionSummary(st, commissions.OPEN_COMMISSIONS);
    assert.equal(col.totalProofs, 2);
    assert.equal(col.milestones[0].unlocked, true);
    assert.equal(col.milestones[1].unlocked, false);
  }

  // Verify V4 Press Run mode: 3 runs, commonPar === validPar, stage-aware solver, boundary Undo, hints, and storage
  assert.equal(commissions.PRESS_RUNS.length, 3, 'Must have 3 Press Runs');
  for (const run of commissions.PRESS_RUNS) {
    const rc = commissions.solvePressRun(run, dict, { commonOnly: true });
    const rv = commissions.solvePressRun(run, dict, { commonOnly: false });
    assert.equal(rc.solvable, true, `Press Run ${run.id} must be solvable`);
    assert.equal(rc.par, run.par, `Press Run ${run.id} commonPar ${rc.par} != ${run.par}`);
    assert.equal(rv.par, run.par, `Press Run ${run.id} validPar ${rv.par} != ${run.par}`);
  }

  // Test PR-1 playback, Undo across Order 1->2 boundary, hints, and storage persistence
  {
    const mem = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = v; } };
    let st = loadStore(mem);
    let pr = createGameState(commissions.PRESS_RUNS[0]);
    assert.equal(pr.isPressRun, true);
    assert.equal(pr.stageIndex, 0);

    // Hints work across Press Run
    const ph1 = requestHint(pr, dict);
    assert.equal(ph1.found, true);
    const ph2 = requestHint(pr, dict);
    assert.equal(ph2.found, true);
    assert.equal(ph2.exact, true);

    // Execute Order 1: A->O (COT/MOP), T->W (COW/MOP)
    tryChangeLetter(pr, 1, 'O', dict, 1000);
    assert.equal(pr.stageIndex, 0);
    const o1 = tryChangeLetter(pr, 2, 'W', dict, 2000);
    assert.equal(o1.orderStamped, true);
    assert.equal(pr.stageIndex, 1);
    assert.equal(pr.fulfilledOrders.length, 1);
    assert.deepEqual(pr.fulfilledOrders[0].words, ['COW', 'MOP']);

    // Undo across Order 1 boundary must revert stageIndex back to 0!
    assert.equal(undoMove(pr), true);
    assert.equal(pr.stageIndex, 0);
    assert.equal(pr.fulfilledOrders.length, 0);

    // Finish full run: T->W (Order 1: COW/MOP), C->B (Order 2: BOW/MOP), M->H (Order 3: BOW/HOP)
    tryChangeLetter(pr, 2, 'W', dict, 3000);
    const o2 = tryChangeLetter(pr, 0, 'B', dict, 4000);
    assert.equal(o2.orderStamped, true);
    assert.equal(pr.stageIndex, 2);
    const o3 = tryChangeLetter(pr, 3, 'H', dict, 5000);
    assert.equal(o3.solved, true);
    assert.equal(pr.movesUsed, 4);
    assert.equal(pr.fulfilledOrders.length, 3);
    st = recordPuzzleCompletion(st, pr, 'gold', mem);
    assert.equal(st.pressRuns['PR-1'].bestMoves, 4);
    assert.ok(st.pressRuns['PR-1'].sequences[0].includes('COW × MOP → BOW × MOP → BOW × HOP'));
  }

  console.log('PHASE 4 (V4) VERIFICATION PASSED:', {
  chapters: CHAPTERS.length,
  curatedPuzzles: CURATED_PUZZLES.length,
  openCommissions: commissions.OPEN_COMMISSIONS.length,
  pressRuns: commissions.PRESS_RUNS.length,
  srcFilesParsed: srcFiles.length,
});

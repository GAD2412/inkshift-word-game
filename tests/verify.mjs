import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const rootDir = '/Users/vutruonggiang/.gemini/antigravity/scratch/inkshift';

globalThis.window = globalThis;
require(path.join(rootDir, 'game/vendor/dictionary.min.js'));
const { createDictionary } = require(path.join(rootDir, 'game/src/dictionary.js'));
const { solveBoard, computeEducationalHint } = require(path.join(rootDir, 'game/src/solver.js'));
const { PROTOTYPE_PUZZLES } = require(path.join(rootDir, 'game/src/puzzles.js'));
const {
  createGameState,
  tryChangeLetter,
  undoMove,
  restartPuzzle,
  requestHint,
  getCurrentWords,
} = require(path.join(rootDir, 'game/src/engine.js'));

const dict = createDictionary(globalThis.INKSHIFT_DICT_DATA);
assert.ok(dict.stats().common >= 4000, 'Common dictionary should hold >= 4000 words');
assert.ok(dict.stats().valid >= 7000, 'Valid dictionary should hold >= 7000 words');

// 1. Verify all 5 prototype puzzles via complete board-state BFS
for (const p of PROTOTYPE_PUZZLES) {
  const resCommon = solveBoard(p, dict, { commonOnly: true, maxStates: 60000 });
  const resValid = solveBoard(p, dict, { commonOnly: false, maxStates: 60000 });
  assert.equal(resCommon.solvable, true, `Puzzle ${p.id} must be solvable in common tier`);
  assert.equal(resValid.solvable, true, `Puzzle ${p.id} must be solvable in valid tier`);
  assert.equal(resCommon.par, p.par, `Puzzle ${p.id} common par mismatch: got ${resCommon.par}, expected ${p.par}`);
  assert.equal(resValid.par, p.par, `Puzzle ${p.id} valid par mismatch (obscure shortcut!): got ${resValid.par}, expected ${p.par}`);
  assert.ok(p.budget >= p.par, `Puzzle ${p.id} budget must be >= par`);

  // Verify replaying optimal moves in engine actually solves the puzzle in exact par moves
  let game = createGameState(p);
  for (const m of resCommon.moves) {
    const out = tryChangeLetter(game, m.cellIndex, m.to, dict);
    assert.equal(out.ok, true, `Optimal move ${m.from}->${m.to} failed in engine for Puzzle ${p.id}`);
  }
  assert.equal(game.solved, true, `Puzzle ${p.id} not solved after replaying optimal moves`);
  assert.equal(game.movesUsed, p.par, `Puzzle ${p.id} move count mismatch`);

  // Verify Undo + Restart
  assert.equal(undoMove(game), true);
  assert.equal(game.solved, false);
  assert.equal(game.movesUsed, p.par - 1);
  game = restartPuzzle(game);
  assert.equal(game.movesUsed, 0);
  assert.equal(game.state, game.layout.startState);
}

// 2. Verify invalid pivot move does NOT corrupt state and gives per-word feedback
{
  const p1 = PROTOTYPE_PUZZLES[0]; // CAT x MAP -> HIT x MIX
  const game = createGameState(p1);
  const pivotIdx = game.layout.cells.find((c) => c.isPivot).index;
  const beforeState = game.state;
  const bad = tryChangeLetter(game, pivotIdx, 'I', dict); // CIT & MIP are invalid
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'invalid-word');
  assert.equal(game.state, beforeState, 'Invalid move must not mutate board state');
  assert.equal(game.movesUsed, 0, 'Invalid move must not consume a move');
  assert.equal(bad.perWord.length, 2);
  assert.equal(bad.perWord[0].valid, false);
  assert.equal(bad.perWord[1].valid, false);
}

// 3. Verify Z, R, H work as real letter inputs in engine
{
  const p1 = PROTOTYPE_PUZZLES[0]; // CAT x MAP
  const game = createGameState(p1);
  const cell0 = 0; // 'C' in CAT -> 'R' gives RAT (valid!)
  const resR = tryChangeLetter(game, cell0, 'R', dict);
  assert.equal(resR.ok, true, 'Letter R must work as word letter (CAT->RAT)');
  const resH = tryChangeLetter(game, cell0, 'H', dict);
  assert.equal(resH.ok, true, 'Letter H must work as word letter (RAT->HAT)');
  // 'Z' in MAP -> ZAP? Let's test cell of 'M' in MAP
  const mCell = game.layout.cellMap.get('0,1');
  const resZ = tryChangeLetter(game, mCell, 'Z', dict);
  assert.equal(resZ.ok, true, 'Letter Z must work as word letter (MAP->ZAP)');
}

// 4. Verify educational hint (first call explains strategy, second call reveals exact letter)
{
  const p1 = PROTOTYPE_PUZZLES[0];
  const game = createGameState(p1);
  const h1 = requestHint(game, dict);
  assert.equal(h1.found, true);
  assert.equal(h1.exact, false);
  assert.ok(h1.message.includes('Stage') || h1.message.includes('Prepare'));
  const h2 = requestHint(game, dict);
  assert.equal(h2.found, true);
  assert.equal(h2.exact, true);
  assert.ok(['X', 'H'].includes(h2.letter));
}

// 5. Verify Puzzle 4 (The Detour) cannot be solved if matching 'Y' in WARY->FURY stays locked
{
  const p4 = PROTOTYPE_PUZZLES[3];
  const game = createGameState(p4);
  const yIdx = game.layout.cellMap.get('1,3'); // WARY[3] == 'Y'
  // Confirm start and target both have Y
  assert.equal(game.layout.cells[yIdx].start, 'Y');
  assert.equal(game.layout.cells[yIdx].target, 'Y');
  // Confirm BFS moves actually modify yIdx temporarily
  const res = solveBoard(p4, dict, { commonOnly: false, maxStates: 60000 });
  const touchedY = res.moves.some((m) => m.cellIndex === yIdx);
  assert.equal(touchedY, true, 'Puzzle 4 optimal solution must temporarily modify the matching Y tile');
}

// 6. Verify all game/src/*.js files parse cleanly as ES modules (make.fun js_parses check)
const srcFiles = fs.readdirSync(path.join(rootDir, 'game/src')).filter((f) => f.endsWith('.js'));
for (const f of srcFiles) {
  const code = fs.readFileSync(path.join(rootDir, 'game/src', f), 'utf8');
  new vm.SourceTextModule(code);
}

console.log('ALL VERIFICATIONS PASSED:', {
  dictCommon: dict.stats().common,
  dictValid: dict.stats().valid,
  puzzlesVerified: PROTOTYPE_PUZZLES.length,
  srcModulesParsed: srcFiles.length,
});

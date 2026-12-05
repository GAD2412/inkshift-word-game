(function (root) {
  'use strict';

  function getSolver() {
    return root.InkshiftSolver || (typeof require !== 'undefined' ? require('./solver.js') : null);
  }

  function createGameState(puzzle) {
    const solver = getSolver();
    const layout = solver.compileBoardLayout(puzzle);
    return {
      puzzle,
      layout,
      state: layout.startState,
      selectedCell: firstEditableCell(layout, layout.startState),
      history: [],
      movesUsed: 0,
      solved: layout.startState === layout.targetState,
      overBudget: false,
      hintLevel: 0,
      lastHint: null,
      lastFeedback: {
        kind: 'info',
        title: puzzle.title,
        detail: puzzle.blurb,
        perWord: [],
        changedCell: null,
        isPivotShift: false,
      },
    };
  }

  function firstEditableCell(layout, state) {
    for (let i = 0; i < layout.cells.length; i++) {
      if (state[i] !== layout.targetState[i]) return i;
    }
    return 0;
  }

  function getCurrentWords(game) {
    const solver = getSolver();
    const current = solver.extractAllWords(game.state, game.layout);
    return game.layout.words.map((spec, idx) => ({
      id: spec.id,
      label: spec.label,
      dir: spec.dir,
      current: current[idx],
      target: spec.target,
      matched: current[idx] === spec.target,
      cellIndices: spec.cellIndices,
    }));
  }

  function buildCandidateWordsForCell(game, cellIdx, letter, dict) {
    const cell = game.layout.cells[cellIdx];
    const results = [];
    for (let i = 0; i < cell.wordIndices.length; i++) {
      const wIdx = cell.wordIndices[i];
      const spec = game.layout.words[wIdx];
      let before = '';
      let after = '';
      for (let k = 0; k < spec.cellIndices.length; k++) {
        const idx = spec.cellIndices[k];
        before += game.state[idx];
        after += idx === cellIdx ? letter : game.state[idx];
      }
      results.push({
        id: spec.id,
        label: spec.label,
        before,
        after,
        valid: dict.isValidWord(after),
        matchedTarget: after === spec.target,
      });
    }
    return results;
  }

  function tryChangeLetter(game, cellIdx, rawLetter, dict) {
    if (game.solved) {
      return { ok: false, reason: 'solved', game };
    }
    if (cellIdx < 0 || cellIdx >= game.layout.cells.length) {
      return { ok: false, reason: 'invalid-cell', game };
    }

    const letter = dict.normalize(rawLetter);
    if (!/^[A-Z]$/.test(letter)) {
      return { ok: false, reason: 'invalid-letter', game };
    }

    const prevLetter = game.state[cellIdx];
    if (letter === prevLetter) {
      game.lastFeedback = {
        kind: 'info',
        title: `Tile already holds ${letter}`,
        detail: 'Pick another letter A–Z to transform the word.',
        perWord: [],
        changedCell: null,
        isPivotShift: false,
      };
      return { ok: false, reason: 'unchanged', game };
    }

    const perWord = buildCandidateWordsForCell(game, cellIdx, letter, dict);
    const allValid = perWord.every((w) => w.valid);
    const cell = game.layout.cells[cellIdx];

    if (!allValid) {
      const broken = perWord.filter((w) => !w.valid).map((w) => w.after);
      game.lastFeedback = {
        kind: 'error',
        title: `Blocked: ${broken.join(' & ')} not in dictionary`,
        detail: cell.isPivot
          ? 'All intersecting words must stay valid when shifting a Brass Pivot. Stage the outer letters first.'
          : 'Every change must leave a valid English word.',
        perWord,
        changedCell: cellIdx,
        isPivotShift: false,
      };
      return { ok: false, reason: 'invalid-word', perWord, game };
    }

    const nextState = game.state.slice(0, cellIdx) + letter + game.state.slice(cellIdx + 1);
    game.history.push({
      prevState: game.state,
      cellIndex: cellIdx,
      from: prevLetter,
      to: letter,
      isPivot: cell.isPivot,
      perWord,
    });

    game.state = nextState;
    game.movesUsed += 1;
    game.hintLevel = 0;
    game.lastHint = null;
    game.solved = game.state === game.layout.targetState;
    game.overBudget = game.movesUsed > game.puzzle.budget;

    if (game.solved) {
      const medal = getMedal(game.movesUsed, game.puzzle.par, game.puzzle.budget);
      game.lastFeedback = {
        kind: 'win',
        title: cell.isPivot
          ? `Pivot Shift Complete — ${perWord.map((w) => w.after).join(' × ')}!`
          : `Proof Complete in ${game.movesUsed} moves!`,
        detail:
          medal === 'gold'
            ? `Exact Par (${game.puzzle.par} moves) — Master Printer Gold!`
            : `Solved in ${game.movesUsed} moves (Par ${game.puzzle.par}).`,
        perWord,
        changedCell: cellIdx,
        isPivotShift: cell.isPivot,
      };
    } else if (cell.isPivot) {
      const summary = perWord.map((w) => `${w.before} → ${w.after}`).join(' & ');
      game.lastFeedback = {
        kind: 'pivot',
        title: `Pivot Shift! ${prevLetter} → ${letter}`,
        detail: `Shared tile transformed ${summary} in one move.`,
        perWord,
        changedCell: cellIdx,
        isPivotShift: true,
      };
    } else {
      const w = perWord[0];
      game.lastFeedback = {
        kind: 'valid',
        title: `${w.label}: ${w.before} → ${w.after}`,
        detail: w.matchedTarget
          ? `${w.label} now matches target ${w.after}.`
          : `Valid step (${game.movesUsed}/${game.puzzle.budget} moves).`,
        perWord,
        changedCell: cellIdx,
        isPivotShift: false,
      };
    }

    return { ok: true, isPivotShift: cell.isPivot, solved: game.solved, perWord, game };
  }

  function undoMove(game) {
    if (game.history.length === 0) return false;
    const last = game.history.pop();
    game.state = last.prevState;
    game.movesUsed = game.history.length;
    game.selectedCell = last.cellIndex;
    game.solved = game.state === game.layout.targetState;
    game.overBudget = game.movesUsed > game.puzzle.budget;
    game.hintLevel = 0;
    game.lastHint = null;
    game.lastFeedback = {
      kind: 'info',
      title: `Undid ${last.from} → ${last.to}`,
      detail: `Reverted back to move ${game.movesUsed}.`,
      perWord: [],
      changedCell: last.cellIndex,
      isPivotShift: false,
    };
    return true;
  }

  function restartPuzzle(game) {
    return createGameState(game.puzzle);
  }

  function requestHint(game, dict) {
    const solver = getSolver();
    const revealExact = game.hintLevel >= 1;
    const hint = solver.computeEducationalHint(game.puzzle, game.state, dict, revealExact);
    if (hint.found) {
      game.hintLevel = Math.min(2, game.hintLevel + 1);
      game.selectedCell = hint.cellIndex;
      game.lastHint = hint;
      game.lastFeedback = {
        kind: 'hint',
        title: hint.title,
        detail: hint.message,
        perWord: [],
        changedCell: hint.cellIndex,
        isPivotShift: false,
      };
    } else {
      game.lastFeedback = {
        kind: 'error',
        title: hint.title,
        detail: hint.message,
        perWord: [],
        changedCell: null,
        isPivotShift: false,
      };
    }
    return hint;
  }

  function getMedal(moves, par, budget) {
    if (moves <= par) return 'gold';
    if (moves <= par + 1) return 'silver';
    if (moves <= budget) return 'bronze';
    return 'completed';
  }

  root.InkshiftEngine = {
    createGameState,
    getCurrentWords,
    tryChangeLetter,
    undoMove,
    restartPuzzle,
    requestHint,
    getMedal,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      createGameState,
      getCurrentWords,
      tryChangeLetter,
      undoMove,
      restartPuzzle,
      requestHint,
      getMedal,
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);

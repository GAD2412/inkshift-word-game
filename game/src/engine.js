(function (root) {
  'use strict';

  function getSolver() {
    return root.InkshiftSolver || (typeof require !== 'undefined' ? require('./solver.js') : null);
  }

  function getCommissions() {
    return root.InkshiftCommissions || (typeof require !== 'undefined' ? require('./commissions.js') : null);
  }

  function firstEditableCell(layout, state) {
    for (let i = 0; i < layout.cells.length; i++) {
      if (state[i] !== layout.targetState[i]) return i;
    }
    return 0;
  }

  function createGameState(puzzle) {
    const solver = getSolver();
    const comm = getCommissions();
    const isOpen = puzzle.mode === 'open';
    const layoutPuzzle = isOpen
      ? { ...puzzle, words: puzzle.words.map((w) => ({ ...w, target: w.start })) }
      : puzzle;
    const layout = solver.compileBoardLayout(layoutPuzzle);
    const openEval = isOpen && comm ? comm.evaluateOpenBoard(puzzle, layout.startState, layout, 0) : null;
    return {
      puzzle,
      isOpen,
      layout,
      state: layout.startState,
      selectedCell: isOpen ? 0 : firstEditableCell(layout, layout.startState),
      history: [],
      movesUsed: 0,
      pivotShifts: 0,
      invalidAttempts: 0,
      hintsUsed: 0,
      startedAt: null,
      finishedAt: null,
      elapsedMs: 0,
      solved: isOpen ? Boolean(openEval && openEval.solved) : layout.startState === layout.targetState,
      openEval,
      overBudget: false,
      hintLevel: 0,
      lastHint: null,
      lastFeedback: {
        kind: 'info',
        title: puzzle.title,
        detail: puzzle.blurb,
        perWord: [],
        changedCell: null,
        changedFrom: null,
        changedTo: null,
        affectedCellIndices: [],
        wordCount: 0,
        isPivotShift: false,
        wordNote: null,
      },
    };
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
        dir: spec.dir,
        before,
        after,
        cellIndices: spec.cellIndices,
        valid: dict.isValidWord(after),
        matchedTarget: after === spec.target,
      });
    }
    return results;
  }

  function tryChangeLetter(game, cellIdx, rawLetter, dict, nowMs) {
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

    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    if (game.startedAt === null) {
      game.startedAt = now;
    }

    const prevLetter = game.state[cellIdx];
    if (letter === prevLetter) {
      game.lastFeedback = {
        kind: 'info',
        title: `Tile already holds ${letter}`,
        detail: 'Pick another letter A–Z to transform the word.',
        perWord: [],
        changedCell: null,
        changedFrom: null,
        changedTo: null,
        affectedCellIndices: [],
        wordCount: 0,
        isPivotShift: false,
      };
      return { ok: false, reason: 'unchanged', game };
    }

    const perWord = buildCandidateWordsForCell(game, cellIdx, letter, dict);
    const allValid = perWord.every((w) => w.valid);
    const cell = game.layout.cells[cellIdx];
    const affectedCellSet = new Set();
    for (let i = 0; i < perWord.length; i++) {
      for (let k = 0; k < perWord[i].cellIndices.length; k++) {
        affectedCellSet.add(perWord[i].cellIndices[k]);
      }
    }
    const affectedCellIndices = Array.from(affectedCellSet);

    if (!allValid) {
      game.invalidAttempts += 1;
      const broken = perWord.filter((w) => !w.valid).map((w) => w.after);
      const brokenLabels = perWord.filter((w) => !w.valid).map((w) => w.label);
      game.lastFeedback = {
        kind: 'error',
        title: `Blocked: ${broken.join(' & ')} invalid`,
        detail: cell.isPivot
          ? `Board remains valid. Stage an outer letter on ${brokenLabels.join(' & ')} before shifting this ❖ pivot (free try).`
          : `Not in dictionary—board remains valid (free try).`,
        perWord,
        changedCell: cellIdx,
        changedFrom: prevLetter,
        changedTo: letter,
        affectedCellIndices,
        wordCount: perWord.length,
        isPivotShift: false,
        wordNote: null,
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
    if (cell.isPivot) game.pivotShifts += 1;
    game.hintLevel = 0;
    game.lastHint = null;

    const comm = getCommissions();
    if (game.isOpen && comm) {
      game.openEval = comm.evaluateOpenBoard(game.puzzle, game.state, game.layout, game.pivotShifts);
      game.solved = game.openEval.solved;
    } else {
      game.solved = game.state === game.layout.targetState;
    }
    game.overBudget = game.movesUsed > game.puzzle.budget;

    let wordNote = null;
    if (comm && comm.WORD_NOTES) {
      for (let i = 0; i < perWord.length; i++) {
        const note = comm.WORD_NOTES[perWord[i].after];
        if (note) {
          wordNote = `${perWord[i].after}: ${note}`;
          break;
        }
      }
    }

    if (game.solved) {
      game.finishedAt = now;
      game.elapsedMs = Math.max(0, now - game.startedAt);
      const medal = getMedal(game.movesUsed, game.puzzle.par, game.puzzle.budget);
      const finalWords = perWord.map((w) => w.after).join(' × ');
      game.lastFeedback = {
        kind: 'win',
        title: game.isOpen
          ? `Commission Fulfilled — ${game.openEval.words.join(' × ')}`
          : cell.isPivot
          ? `Pivot Shift Complete — ${finalWords}`
          : `Proof Complete in ${game.movesUsed} moves`,
        detail:
          medal === 'gold'
            ? `Exact Par (${game.puzzle.par} moves) — Master Printer Gold!`
            : `Solved in ${game.movesUsed} moves (Par ${game.puzzle.par}).`,
        perWord,
        changedCell: cellIdx,
        changedFrom: prevLetter,
        changedTo: letter,
        affectedCellIndices,
        wordCount: perWord.length,
        isPivotShift: cell.isPivot,
        wordNote,
      };
    } else if (cell.isPivot) {
      const summary = perWord.map((w) => `${w.before} → ${w.after}`).join(' · ');
      game.lastFeedback = {
        kind: 'pivot',
        title: `${prevLetter} → ${letter} · ${perWord.length} WORDS · 1 MOVE`,
        detail: summary,
        perWord,
        changedCell: cellIdx,
        changedFrom: prevLetter,
        changedTo: letter,
        affectedCellIndices,
        wordCount: perWord.length,
        isPivotShift: true,
        wordNote,
      };
    } else {
      const w = perWord[0];
      game.lastFeedback = {
        kind: 'valid',
        title: `${w.label}: ${w.before} → ${w.after}`,
        detail: !game.isOpen && w.matchedTarget
          ? `${w.label} now matches target ${w.after}.`
          : `Valid step (${game.movesUsed}/${game.puzzle.budget} moves).`,
        perWord,
        changedCell: cellIdx,
        changedFrom: prevLetter,
        changedTo: letter,
        affectedCellIndices,
        wordCount: perWord.length,
        isPivotShift: false,
        wordNote,
      };
    }

    return { ok: true, isPivotShift: cell.isPivot, solved: game.solved, perWord, game };
  }

  function undoMove(game) {
    if (game.history.length === 0) return false;
    const last = game.history.pop();
    game.state = last.prevState;
    game.movesUsed = game.history.length;
    if (last.isPivot && game.pivotShifts > 0) game.pivotShifts -= 1;
    game.selectedCell = last.cellIndex;
    const comm = getCommissions();
    if (game.isOpen && comm) {
      game.openEval = comm.evaluateOpenBoard(game.puzzle, game.state, game.layout, game.pivotShifts);
      game.solved = game.openEval.solved;
    } else {
      game.solved = game.state === game.layout.targetState;
    }
    if (!game.solved) game.finishedAt = null;
    game.overBudget = game.movesUsed > game.puzzle.budget;
    game.hintLevel = 0;
    game.lastHint = null;
    game.lastFeedback = {
      kind: 'info',
      title: `Undid ${last.from} → ${last.to}`,
      detail: `Reverted back to move ${game.movesUsed}.`,
      perWord: [],
      changedCell: last.cellIndex,
      changedFrom: null,
      changedTo: null,
      affectedCellIndices: [],
      wordCount: 0,
      isPivotShift: false,
    };
    return true;
  }

  function restartPuzzle(game) {
    return createGameState(game.puzzle);
  }

  function computeOpenHint(game, dict, revealExact) {
    const solver = getSolver();
    const comm = getCommissions();
    if (!comm) return { found: false, title: 'Hint unavailable', message: 'Commissions module not loaded.' };
    const minPivots = game.puzzle.minPivots || 1;
    const startPivots = Math.min(minPivots, game.pivotShifts);
    const q = [{ state: game.state, pivots: startPivots, firstMove: null }];
    const vis = new Set([`${game.state}|${startPivots}`]);
    let head = 0;
    while (head < q.length && vis.size < 25000) {
      const cur = q[head++];
      const ev = comm.evaluateOpenBoard(game.puzzle, cur.state, game.layout, cur.pivots);
      if (ev.solved && cur.firstMove) {
        const m = cur.firstMove;
        const cell = game.layout.cells[m.cellIndex];
        const labels = cell.wordIndices.map((wi) => game.layout.words[wi].label).join(' & ');
        return {
          found: true,
          exact: revealExact,
          cellIndex: m.cellIndex,
          letter: revealExact ? m.to : null,
          title: revealExact ? `Try ${m.from} → ${m.to}` : `Focus on ${labels}`,
          message: revealExact
            ? `Change Row ${cell.r + 1} Col ${cell.c + 1} to ${m.to} (leads toward ${ev.words.join(' / ')}).`
            : `Look at Row ${cell.r + 1} Col ${cell.c + 1}${cell.isPivot ? ' (❖ Brass Pivot)' : ''} to advance toward a valid commission.`,
        };
      }
      const nbs = solver.getLegalNeighbors(cur.state, game.layout, dict.commonSet);
      for (let i = 0; i < nbs.length; i++) {
        const nb = nbs[i];
        const np = Math.min(minPivots, cur.pivots + (game.layout.cells[nb.cellIndex].isPivot ? 1 : 0));
        const k = `${nb.state}|${np}`;
        if (!vis.has(k)) {
          vis.add(k);
          q.push({ state: nb.state, pivots: np, firstMove: cur.firstMove || nb });
        }
      }
    }
    return { found: false, title: 'No route from here', message: 'Undo or restart to try a different branch.' };
  }

  function requestHint(game, dict) {
    const solver = getSolver();
    const revealExact = game.hintLevel >= 1;
    const hint = game.isOpen
      ? computeOpenHint(game, dict, revealExact)
      : solver.computeEducationalHint(game.puzzle, game.state, dict, revealExact);
    if (hint.found) {
      game.hintsUsed += 1;
      game.hintLevel = Math.min(2, game.hintLevel + 1);
      game.selectedCell = hint.cellIndex;
      game.lastHint = hint;
      const cell = game.layout.cells[hint.cellIndex];
      const linked = [];
      for (const wi of cell.wordIndices) {
        linked.push(...game.layout.words[wi].cellIndices);
      }
      game.lastFeedback = {
        kind: 'hint',
        title: hint.title,
        detail: hint.message,
        perWord: [],
        changedCell: hint.cellIndex,
        changedFrom: null,
        changedTo: hint.letter || null,
        affectedCellIndices: Array.from(new Set(linked)),
        wordCount: cell.wordIndices.length,
        isPivotShift: false,
      };
    } else {
      game.lastFeedback = {
        kind: 'error',
        title: hint.title,
        detail: hint.message,
        perWord: [],
        changedCell: null,
        changedFrom: null,
        changedTo: null,
        affectedCellIndices: [],
        wordCount: 0,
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

  function formatDuration(ms) {
    const secs = Math.max(0, Math.round((ms || 0) / 1000));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  root.InkshiftEngine = {
    createGameState,
    getCurrentWords,
    buildCandidateWordsForCell,
    tryChangeLetter,
    undoMove,
    restartPuzzle,
    requestHint,
    getMedal,
    formatDuration,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      createGameState,
      getCurrentWords,
      buildCandidateWordsForCell,
      tryChangeLetter,
      undoMove,
      restartPuzzle,
      requestHint,
      getMedal,
      formatDuration,
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);

(function (root) {
  'use strict';

  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  /**
   * Compiles a puzzle definition into indexed grid cells, word spans, and start/target states.
   * Ensures every intersecting cell agrees on both start and target letters.
   */
  function compileBoardLayout(puzzle) {
    const cellMap = new Map();
    const cells = [];
    const wordSpecs = [];

    for (let wIdx = 0; wIdx < puzzle.words.length; wIdx++) {
      const w = puzzle.words[wIdx];
      const start = String(w.start).toUpperCase();
      const target = String(w.target).toUpperCase();
      if (start.length !== target.length) {
        throw new Error(`Word ${w.id} start/target length mismatch.`);
      }
      const cellIndices = [];
      for (let i = 0; i < start.length; i++) {
        const r = w.dir === 'H' ? w.r : w.r + i;
        const c = w.dir === 'H' ? w.c + i : w.c;
        const key = `${r},${c}`;
        let cellIdx = cellMap.get(key);
        if (cellIdx === undefined) {
          cellIdx = cells.length;
          cellMap.set(key, cellIdx);
          cells.push({
            index: cellIdx,
            r,
            c,
            start: start[i],
            target: target[i],
            wordIndices: [],
          });
        } else {
          const existing = cells[cellIdx];
          if (existing.start !== start[i] || existing.target !== target[i]) {
            throw new Error(
              `Intersection mismatch at (${r},${c}) in puzzle ${puzzle.id}: ${existing.start}/${existing.target} vs ${start[i]}/${target[i]}`
            );
          }
        }
        cells[cellIdx].wordIndices.push(wIdx);
        cellIndices.push(cellIdx);
      }
      wordSpecs.push({
        id: w.id,
        label: w.label || w.id,
        dir: w.dir,
        r: w.r,
        c: w.c,
        length: start.length,
        start,
        target,
        cellIndices,
      });
    }

    for (let i = 0; i < cells.length; i++) {
      cells[i].isPivot = cells[i].wordIndices.length > 1;
    }

    const startState = cells.map((cell) => cell.start).join('');
    const targetState = cells.map((cell) => cell.target).join('');

    return {
      rows: puzzle.rows,
      cols: puzzle.cols,
      cells,
      cellMap,
      words: wordSpecs,
      startState,
      targetState,
    };
  }

  function extractWord(state, wordSpec, cellIndex, overrideChar) {
    let out = '';
    const indices = wordSpec.cellIndices;
    for (let i = 0; i < indices.length; i++) {
      const idx = indices[i];
      out += idx === cellIndex ? overrideChar : state[idx];
    }
    return out;
  }

  function extractAllWords(state, layout) {
    const out = [];
    for (let i = 0; i < layout.words.length; i++) {
      out.push(extractWord(state, layout.words[i], -1, ''));
    }
    return out;
  }

  /**
   * Generates all legal single-letter board transitions where every word passing
   * through the changed cell remains valid in the dictionary.
   */
  function getLegalNeighbors(state, layout, wordSet, lockedSet) {
    const neighbors = [];
    const cells = layout.cells;
    for (let cellIdx = 0; cellIdx < cells.length; cellIdx++) {
      if (lockedSet && lockedSet.has(cellIdx)) continue;
      const cur = state[cellIdx];
      const wordIndices = cells[cellIdx].wordIndices;
      for (let a = 0; a < ALPHABET.length; a++) {
        const ch = ALPHABET[a];
        if (ch === cur) continue;
        let allValid = true;
        for (let k = 0; k < wordIndices.length; k++) {
          const wSpec = layout.words[wordIndices[k]];
          const candidate = extractWord(state, wSpec, cellIdx, ch);
          if (!wordSet.has(candidate)) {
            allValid = false;
            break;
          }
        }
        if (allValid) {
          const nextState = state.slice(0, cellIdx) + ch + state.slice(cellIdx + 1);
          neighbors.push({
            state: nextState,
            cellIndex: cellIdx,
            from: cur,
            to: ch,
          });
        }
      }
    }
    return neighbors;
  }

  function reconstructPath(meetState, fwdParent, bwdParent, layout) {
    const states = [meetState];
    let cur = meetState;
    while (fwdParent.has(cur)) {
      const step = fwdParent.get(cur);
      if (!step) break;
      states.unshift(step.prev);
      cur = step.prev;
    }
    cur = meetState;
    while (bwdParent.has(cur)) {
      const step = bwdParent.get(cur);
      if (!step) break;
      states.push(step.prev);
      cur = step.prev;
    }

    const moves = [];
    for (let i = 0; i < states.length - 1; i++) {
      const prev = states[i];
      const next = states[i + 1];
      let changedIdx = -1;
      for (let c = 0; c < prev.length; c++) {
        if (prev[c] !== next[c]) {
          changedIdx = c;
          break;
        }
      }
      const cell = layout.cells[changedIdx];
      moves.push({
        cellIndex: changedIdx,
        r: cell.r,
        c: cell.c,
        from: prev[changedIdx],
        to: next[changedIdx],
        isPivot: cell.isPivot,
        wordsAfter: extractAllWords(next, layout),
        stateAfter: next,
      });
    }
    return { states, moves };
  }

  /**
   * Complete board-state Bidirectional BFS solving all intersecting word constraints together.
   * Bounded by maxStates and maxMillis so UI hints never freeze the main thread.
   */
  function solveBoard(puzzle, dict, opts) {
    const options = opts || {};
    const layout = compileBoardLayout(puzzle);
    const start = options.fromState || layout.startState;
    const goal = layout.targetState;
    const wordSet = options.commonOnly ? dict.commonSet : dict.validSet;
    const maxStates = options.maxStates || 45000;
    const maxMillis = options.maxMillis || 250;
    const lockedSet = options.lockedCells ? new Set(options.lockedCells) : null;
    const t0 = Date.now();

    if (start === goal) {
      return { solvable: true, par: 0, moves: [], states: [start], explored: 1, layout };
    }

    if (lockedSet) {
      for (const idx of lockedSet) {
        if (start[idx] !== goal[idx]) {
          return { solvable: false, par: Infinity, moves: [], states: [], explored: 0, layout, reason: 'locked mismatch' };
        }
      }
    }

    for (let i = 0; i < layout.words.length; i++) {
      const wStart = extractWord(start, layout.words[i], -1, '');
      const wGoal = extractWord(goal, layout.words[i], -1, '');
      if (!wordSet.has(wStart) || !wordSet.has(wGoal)) {
        return {
          solvable: false,
          par: Infinity,
          moves: [],
          states: [],
          explored: 0,
          layout,
          reason: `Word not in ${options.commonOnly ? 'common' : 'valid'} set: ${wStart} / ${wGoal}`,
        };
      }
    }

    const fwdParent = new Map();
    const bwdParent = new Map();
    fwdParent.set(start, null);
    bwdParent.set(goal, null);

    let fwdQueue = [start];
    let bwdQueue = [goal];
    let explored = 2;

    while (fwdQueue.length > 0 && bwdQueue.length > 0) {
      if (explored > maxStates || (Date.now() - t0) > maxMillis) {
        return { solvable: false, par: Infinity, moves: [], states: [], explored, layout, capped: true };
      }

      if (fwdQueue.length <= bwdQueue.length) {
        const nextQueue = [];
        for (let q = 0; q < fwdQueue.length; q++) {
          const cur = fwdQueue[q];
          const neighbors = getLegalNeighbors(cur, layout, wordSet, lockedSet);
          for (let n = 0; n < neighbors.length; n++) {
            const nb = neighbors[n];
            if (!fwdParent.has(nb.state)) {
              fwdParent.set(nb.state, { prev: cur });
              explored++;
              if (bwdParent.has(nb.state)) {
                const path = reconstructPath(nb.state, fwdParent, bwdParent, layout);
                return {
                  solvable: true,
                  par: path.moves.length,
                  moves: path.moves,
                  states: path.states,
                  explored,
                  layout,
                };
              }
              nextQueue.push(nb.state);
            }
          }
          if (explored > maxStates || (Date.now() - t0) > maxMillis) {
            return { solvable: false, par: Infinity, moves: [], states: [], explored, layout, capped: true };
          }
        }
        fwdQueue = nextQueue;
      } else {
        const nextQueue = [];
        for (let q = 0; q < bwdQueue.length; q++) {
          const cur = bwdQueue[q];
          const neighbors = getLegalNeighbors(cur, layout, wordSet, lockedSet);
          for (let n = 0; n < neighbors.length; n++) {
            const nb = neighbors[n];
            if (!bwdParent.has(nb.state)) {
              bwdParent.set(nb.state, { prev: cur });
              explored++;
              if (fwdParent.has(nb.state)) {
                const path = reconstructPath(nb.state, fwdParent, bwdParent, layout);
                return {
                  solvable: true,
                  par: path.moves.length,
                  moves: path.moves,
                  states: path.states,
                  explored,
                  layout,
                };
              }
              nextQueue.push(nb.state);
            }
          }
          if (explored > maxStates || (Date.now() - t0) > maxMillis) {
            return { solvable: false, par: Infinity, moves: [], states: [], explored, layout, capped: true };
          }
        }
        bwdQueue = nextQueue;
      }
    }

    return { solvable: false, par: Infinity, moves: [], states: [], explored, layout };
  }

  /**
   * Produces an educational strategic hint first (which word/pivot needs staging),
   * and an exact step hint if the player asks a second time on the same board state.
   */
  function computeEducationalHint(puzzle, currentState, dict, revealExact) {
    const commonRes = solveBoard(puzzle, dict, {
      fromState: currentState,
      commonOnly: true,
      maxStates: 25000,
      maxMillis: 90,
    });
    const res = commonRes.solvable
      ? commonRes
      : solveBoard(puzzle, dict, {
          fromState: currentState,
          commonOnly: false,
          maxStates: 25000,
          maxMillis: 110,
        });

    if (!res.solvable || res.moves.length === 0) {
      return {
        found: false,
        title: 'No path from here',
        message: 'No valid path reaches the target from this board. Undo a step or restart the proof.',
        cellIndex: null,
      };
    }

    const nextMove = res.moves[0];
    const layout = res.layout;
    const cell = layout.cells[nextMove.cellIndex];
    const affectedWords = cell.wordIndices.map((idx) => layout.words[idx]);
    const currentWords = extractAllWords(currentState, layout);

    // Check if there is a downstream pivot waiting to shift
    const nextPivotMove = res.moves.find((m) => m.isPivot);
    let strategyText = '';

    if (nextMove.isPivot) {
      const names = affectedWords.map((w) => w.label).join(' & ');
      strategyText = `Both intersecting words (${names}) are ready. Shift the shared Brass Pivot to transform them together.`;
    } else {
      const wSpec = affectedWords[0];
      const curWord = currentWords[cell.wordIndices[0]];
      const isDetour = currentState[nextMove.cellIndex] === cell.target && nextMove.to !== cell.target;
      if (isDetour) {
        strategyText = `Detour needed: ${wSpec.label} (${curWord}) has a letter already matching its target, but you must temporarily change it to unlock a bridge word.`;
      } else if (nextPivotMove) {
        const pivotCell = layout.cells[nextPivotMove.cellIndex];
        const pivotCurrent = currentState[nextPivotMove.cellIndex];
        const pivotTarget = pivotCell.target;
        const blockedWords = pivotCell.wordIndices
          .map((idx) => {
            const ws = layout.words[idx];
            const cand = extractWord(currentState, ws, pivotCell.index, pivotTarget);
            return dict.isValidWord(cand) ? null : `${ws.label} (${cand})`;
          })
          .filter(Boolean);
        if (blockedWords.length > 0 && pivotCurrent !== pivotTarget) {
          strategyText = `Stage ${wSpec.label} (${curWord}) first — shifting Pivot ${pivotCurrent}→${pivotTarget} now would leave ${blockedWords.join(' & ')} invalid.`;
        } else {
          strategyText = `Prepare ${wSpec.label} (${curWord} → ${wSpec.target}) along this branch (${res.par} moves left).`;
        }
      } else {
        strategyText = `Adjust ${wSpec.label} (${curWord}) to advance toward ${wSpec.target} (${res.par} moves left).`;
      }
    }

    if (revealExact) {
      const label = affectedWords.map((w) => w.label).join(' × ');
      return {
        found: true,
        exact: true,
        cellIndex: nextMove.cellIndex,
        letter: nextMove.to,
        parLeft: res.par,
        title: `Step: change ${nextMove.from} → ${nextMove.to}`,
        message: `${strategyText} Try setting highlighted tile (${label}) to ${nextMove.to}.`,
      };
    }

    return {
      found: true,
      exact: false,
      cellIndex: nextMove.cellIndex,
      letter: null,
      parLeft: res.par,
      title: nextMove.isPivot ? 'Pivot Ready' : 'Preparation Hint',
      message: `${strategyText} (Click Hint again to reveal the exact letter.)`,
    };
  }

  root.InkshiftSolver = {
    compileBoardLayout,
    extractAllWords,
    getLegalNeighbors,
    solveBoard,
    computeEducationalHint,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      compileBoardLayout,
      extractAllWords,
      getLegalNeighbors,
      solveBoard,
      computeEducationalHint,
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);

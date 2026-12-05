(function (root) {
  'use strict';

  const STORAGE_KEY = 'inkshift_proto_v1';

  function loadRecords() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveRecords(records) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota/disabled errors in restricted contexts
    }
  }

  function boot() {
    const dict = root.InkshiftDict.createDictionary(root.INKSHIFT_DICT_DATA);
    const puzzles = root.InkshiftPuzzles.PROTOTYPE_PUZZLES;
    const engine = root.InkshiftEngine;
    const audio = root.InkshiftAudio;
    const ui = root.InkshiftRender;

    let records = loadRecords();
    const params = new URLSearchParams(root.location ? root.location.search : '');
    const qPuzzle = Number(params.get('puzzle'));
    const initialIdx = puzzles.findIndex((p) => p.id === qPuzzle);
    let currentPuzzleIdx = initialIdx >= 0 ? initialIdx : 0;
    let game = engine.createGameState(puzzles[currentPuzzleIdx]);
    let animOptions = { animCell: null, animClass: '' };

    const dom = {
      tabs: document.getElementById('puzzle-tabs'),
      moveVal: document.getElementById('move-value'),
      parVal: document.getElementById('par-value'),
      btnSound: document.getElementById('btn-sound'),
      soundLabel: document.getElementById('sound-label'),
      kicker: document.getElementById('puzzle-kicker'),
      title: document.getElementById('puzzle-title'),
      challenge: document.getElementById('puzzle-challenge'),
      board: document.getElementById('board-grid'),
      feedbackBar: document.getElementById('feedback-bar'),
      feedbackBadge: document.getElementById('feedback-badge'),
      feedbackTitle: document.getElementById('feedback-title'),
      feedbackDetail: document.getElementById('feedback-detail'),
      feedbackWords: document.getElementById('feedback-words'),
      tray: document.getElementById('letter-tray'),
      btnUndo: document.getElementById('btn-undo'),
      btnRestart: document.getElementById('btn-restart'),
      btnHint: document.getElementById('btn-hint'),
      btnNext: document.getElementById('btn-next'),
      stamp: document.getElementById('completion-stamp'),
      stampSeal: document.getElementById('stamp-seal'),
      stampHeading: document.getElementById('stamp-heading'),
      stampSummary: document.getElementById('stamp-summary'),
      btnReplay: document.getElementById('btn-replay'),
      btnStampNext: document.getElementById('btn-stamp-next'),
      targetMini: document.getElementById('target-mini-grid'),
      wordStatuses: document.getElementById('word-status-list'),
      trailCount: document.getElementById('trail-count'),
      trailList: document.getElementById('trail-list'),
      a11y: document.getElementById('a11y-status'),
    };

    function refresh(anim) {
      animOptions = anim || { animCell: null, animClass: '' };
      const p = game.puzzle;

      ui.renderPuzzleTabs(dom.tabs, puzzles, p.id, records, selectPuzzle);
      dom.kicker.textContent = `PROOF 0${p.id} OF 0${puzzles.length}`;
      dom.title.textContent = p.title;
      dom.challenge.textContent = p.challenge;

      dom.moveVal.textContent = `${game.movesUsed} / ${p.budget}`;
      dom.moveVal.className = 'metric-value' + (game.overBudget ? ' over-budget' : game.movesUsed > p.par ? ' over-par' : '');
      dom.parVal.textContent = `PAR ${p.par}`;

      ui.renderBoard(dom.board, game, animOptions, (cellIdx) => {
        if (game.solved) return;
        game.selectedCell = cellIdx;
        audio.playSelect();
        refresh();
      });

      ui.renderTargetMiniGrid(dom.targetMini, game);
      ui.renderWordStatuses(dom.wordStatuses, engine.getCurrentWords(game));
      ui.renderFeedback(
        dom.feedbackBar,
        dom.feedbackBadge,
        dom.feedbackTitle,
        dom.feedbackDetail,
        dom.feedbackWords,
        game.lastFeedback
      );
      ui.renderLetterTray(dom.tray, game, handleLetterInput);
      ui.renderProofTrail(dom.trailList, dom.trailCount, game);

      dom.btnUndo.disabled = game.history.length === 0;
      const hasNext = currentPuzzleIdx < puzzles.length - 1;
      dom.btnNext.hidden = !game.solved || !hasNext;
      dom.btnStampNext.hidden = !hasNext;

      if (game.solved) {
        const medal = engine.getMedal(game.movesUsed, p.par, p.budget);
        const sealNames = {
          gold: 'GOLD · PAR',
          silver: 'SILVER',
          bronze: 'BRONZE',
          completed: 'PROVED',
        };
        dom.stamp.hidden = false;
        dom.stampSeal.textContent = sealNames[medal] || 'PROVED';
        dom.stampHeading.textContent = `${p.title} Solved!`;
        dom.stampSummary.textContent =
          game.movesUsed <= p.par
            ? `Optimal ${game.movesUsed} moves (Par ${p.par}).`
            : `Completed in ${game.movesUsed} moves (Par ${p.par}). Replay to try for Par!`;
      } else {
        dom.stamp.hidden = true;
      }

      dom.a11y.textContent = `${game.lastFeedback.title}. ${game.lastFeedback.detail}`;
    }

    function selectPuzzle(id) {
      const idx = puzzles.findIndex((p) => p.id === id);
      if (idx === -1) return;
      currentPuzzleIdx = idx;
      game = engine.createGameState(puzzles[idx]);
      refresh();
    }

    function recordSolveIfNeeded() {
      if (!game.solved) return;
      const p = game.puzzle;
      const medal = engine.getMedal(game.movesUsed, p.par, p.budget);
      const prev = records[p.id];
      if (!prev || game.movesUsed < prev.bestMoves) {
        records[p.id] = { bestMoves: game.movesUsed, medal };
        saveRecords(records);
      }
    }

    function handleLetterInput(letter) {
      if (game.solved) return;
      const res = engine.tryChangeLetter(game, game.selectedCell, letter, dict);
      if (res.ok) {
        recordSolveIfNeeded();
        if (res.solved) {
          audio.playSolved();
          refresh({ animCell: game.selectedCell, animClass: res.isPivotShift ? 'anim-pivot' : 'anim-pop' });
        } else if (res.isPivotShift) {
          audio.playPivotShift();
          refresh({ animCell: game.selectedCell, animClass: 'anim-pivot' });
        } else {
          audio.playValidStep();
          refresh({ animCell: game.selectedCell, animClass: 'anim-pop' });
        }
      } else if (res.reason === 'invalid-word') {
        audio.playBlocked();
        refresh({ animCell: game.selectedCell, animClass: 'anim-shake' });
      } else {
        refresh();
      }
    }

    function moveSelectionByArrow(dr, dc) {
      const { layout } = game;
      const cur = layout.cells[game.selectedCell];
      if (!cur) return;
      for (let step = 1; step <= Math.max(layout.rows, layout.cols); step++) {
        const nr = cur.r + dr * step;
        const nc = cur.c + dc * step;
        const idx = layout.cellMap.get(`${nr},${nc}`);
        if (idx !== undefined) {
          game.selectedCell = idx;
          audio.playSelect();
          refresh();
          return;
        }
      }
      // Fallback for cross-shaped boards: pick nearest cell in the pressed half-plane
      let bestIdx = -1;
      let bestScore = Infinity;
      for (const cell of layout.cells) {
        const dRow = cell.r - cur.r;
        const dCol = cell.c - cur.c;
        if ((dr !== 0 && Math.sign(dRow) !== dr) || (dc !== 0 && Math.sign(dCol) !== dc)) continue;
        const primary = dr !== 0 ? Math.abs(dRow) : Math.abs(dCol);
        const cross = dr !== 0 ? Math.abs(dCol) : Math.abs(dRow);
        const score = primary * 10 + cross;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = cell.index;
        }
      }
      if (bestIdx !== -1) {
        game.selectedCell = bestIdx;
        audio.playSelect();
        refresh();
      }
    }

    function handleUndo() {
      if (engine.undoMove(game)) {
        audio.playSelect();
        refresh({ animCell: game.selectedCell, animClass: 'anim-pop' });
      }
    }

    function handleRestart() {
      game = engine.restartPuzzle(game);
      audio.playSelect();
      refresh();
    }

    function handleHint() {
      if (game.solved) return;
      engine.requestHint(game, dict);
      audio.playSelect();
      refresh();
    }

    function handleNext() {
      if (currentPuzzleIdx < puzzles.length - 1) {
        selectPuzzle(puzzles[currentPuzzleIdx + 1].id);
      }
    }

    dom.btnUndo.addEventListener('click', handleUndo);
    dom.btnRestart.addEventListener('click', handleRestart);
    dom.btnHint.addEventListener('click', handleHint);
    dom.btnNext.addEventListener('click', handleNext);
    dom.btnReplay.addEventListener('click', handleRestart);
    dom.btnStampNext.addEventListener('click', handleNext);

    dom.btnSound.addEventListener('click', () => {
      const nextMuted = !audio.isMuted();
      audio.setMuted(nextMuted);
      dom.btnSound.setAttribute('aria-pressed', String(nextMuted));
      dom.soundLabel.textContent = nextMuted ? 'Sound: Off' : 'Sound: On';
    });

    // Keyboard handling: bare A-Z ALWAYS enters letters (never steals Z, R, or H!)
    document.addEventListener('keydown', (ev) => {
      if (ev.isComposing) return;
      const key = ev.key;
      const code = ev.code;

      // Modifier-only shortcuts (use ev.code so macOS Option+R / Option+H work reliably)
      if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && (code === 'KeyZ' || key.toLowerCase() === 'z')) {
        ev.preventDefault();
        handleUndo();
        return;
      }
      if (ev.altKey && !ev.ctrlKey && !ev.metaKey && (code === 'KeyR' || key.toLowerCase() === 'r')) {
        ev.preventDefault();
        handleRestart();
        return;
      }
      if (ev.altKey && !ev.ctrlKey && !ev.metaKey && (code === 'KeyH' || key.toLowerCase() === 'h')) {
        ev.preventDefault();
        handleHint();
        return;
      }

      // Ignore any other modifier combinations so browser shortcuts stay intact
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;

      if (/^[a-zA-Z]$/.test(key)) {
        ev.preventDefault();
        handleLetterInput(key.toUpperCase());
        return;
      }

      if (key === 'ArrowUp') { ev.preventDefault(); moveSelectionByArrow(-1, 0); }
      else if (key === 'ArrowDown') { ev.preventDefault(); moveSelectionByArrow(1, 0); }
      else if (key === 'ArrowLeft') { ev.preventDefault(); moveSelectionByArrow(0, -1); }
      else if (key === 'ArrowRight') { ev.preventDefault(); moveSelectionByArrow(0, 1); }
      else if (key === 'Backspace') {
        ev.preventDefault();
        handleUndo();
      } else if (key === 'Enter' && game.solved) {
        ev.preventDefault();
        handleNext();
      } else if (key === '?') {
        ev.preventDefault();
        handleHint();
      }
    });

    refresh();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);

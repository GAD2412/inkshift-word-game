(function (root) {
  'use strict';

  function boot() {
    const dict = root.InkshiftDict.createDictionary(root.INKSHIFT_DICT_DATA);
    const chapters = root.InkshiftPuzzles.CHAPTERS;
    const allPuzzles = root.InkshiftPuzzles.CURATED_PUZZLES;
    const generator = root.InkshiftGenerator;
    const engine = root.InkshiftEngine;
    const storage = root.InkshiftStorage;
    const audio = root.InkshiftAudio;
    const ui = root.InkshiftRender;

    const store = storage.loadStore();
    if (store.prefs && store.prefs.muted) {
      audio.setMuted(true);
    }

    const params = new URLSearchParams(root.location ? root.location.search : '');
    const qMode = params.get('mode');
    const qDate = params.get('date');
    const qSeed = Number(params.get('seed'));
    const qPuzzle = Number(params.get('puzzle'));

    let mode = 'chapters';
    let activeChapterId = 1;
    let currentPuzzleIdx = 0;
    let endlessIndex = store.endless.currentIndex || 1;
    let game = null;

    if (qMode === 'daily') {
      mode = 'daily';
      game = engine.createGameState(generator.generateDailyPuzzle(qDate || generator.formatDateKey(), dict));
    } else if (qMode === 'endless') {
      mode = 'endless';
      endlessIndex = qSeed > 0 ? qSeed : endlessIndex;
      game = engine.createGameState(generator.generateEndlessPuzzle(endlessIndex, dict));
    } else {
      const targetId = qPuzzle > 0 ? qPuzzle : (store.prefs.lastPuzzleId || 1);
      const foundIdx = allPuzzles.findIndex((p) => p.id === targetId);
      currentPuzzleIdx = foundIdx >= 0 ? foundIdx : 0;
      activeChapterId = allPuzzles[currentPuzzleIdx].chapterId;
      game = engine.createGameState(allPuzzles[currentPuzzleIdx]);
    }

    const dom = {
      overall: document.getElementById('overall-progress'),
      chapterTabs: document.getElementById('chapter-tabs'),
      tabs: document.getElementById('puzzle-tabs'),
      moveVal: document.getElementById('move-value'),
      parVal: document.getElementById('par-value'),
      btnDaily: document.getElementById('btn-daily'),
      btnEndless: document.getElementById('btn-endless'),
      btnSound: document.getElementById('btn-sound'),
      soundLabel: document.getElementById('sound-label'),
      kicker: document.getElementById('puzzle-kicker'),
      title: document.getElementById('puzzle-title'),
      record: document.getElementById('puzzle-record'),
      challenge: document.getElementById('puzzle-challenge'),
      board: document.getElementById('board-grid'),
      feedbackBar: document.getElementById('feedback-bar'),
      feedbackBadge: document.getElementById('feedback-badge'),
      feedbackTitle: document.getElementById('feedback-title'),
      feedbackDetail: document.getElementById('feedback-detail'),
      feedbackWords: document.getElementById('feedback-words'),
      tray: document.getElementById('letter-tray'),
      controlsDock: document.getElementById('controls-dock'),
      btnUndo: document.getElementById('btn-undo'),
      btnRestart: document.getElementById('btn-restart'),
      btnHint: document.getElementById('btn-hint'),
      btnNext: document.getElementById('btn-next'),
      stamp: document.getElementById('completion-stamp'),
      stampSeal: document.getElementById('stamp-seal'),
      stampHeading: document.getElementById('stamp-heading'),
      stampSummary: document.getElementById('stamp-summary'),
      stampStats: document.getElementById('stamp-stats'),
      btnReplay: document.getElementById('btn-replay'),
      btnStampNext: document.getElementById('btn-stamp-next'),
      targetMini: document.getElementById('target-mini-grid'),
      wordStatuses: document.getElementById('word-status-list'),
      trailCount: document.getElementById('trail-count'),
      trailList: document.getElementById('trail-list'),
      a11y: document.getElementById('a11y-status'),
    };

    dom.btnSound.setAttribute('aria-pressed', String(audio.isMuted()));
    dom.soundLabel.textContent = audio.isMuted() ? 'Sound: Off' : 'Sound: On';

    function refresh(anim) {
      const animOptions = anim || { animCell: null, animClass: '' };
      const p = game.puzzle;
      const overall = storage.getOverallSummary(store, allPuzzles);

      dom.overall.textContent = `${overall.solved} / ${overall.total} PROOFS · ★${overall.gold}`;
      dom.btnDaily.classList.toggle('is-active', mode === 'daily');
      dom.btnEndless.classList.toggle('is-active', mode === 'endless');

      const chapterPuzzles = allPuzzles.filter((item) => item.chapterId === activeChapterId);
      ui.renderChapterTabs(dom.chapterTabs, chapters, activeChapterId, mode, store, allPuzzles, selectChapter);
      ui.renderPuzzleTabs(dom.tabs, chapterPuzzles, p.id, store, mode, selectPuzzle);

      if (mode === 'daily') {
        dom.kicker.textContent = `DAILY EDITION · ${p.dateKey}`;
      } else if (mode === 'endless') {
        dom.kicker.textContent = `ENDLESS PRESS · #${endlessIndex}`;
      } else {
        const ch = chapters.find((c) => c.id === p.chapterId);
        dom.kicker.textContent = `CH. ${p.chapterId} ${ch ? ch.name.toUpperCase() : ''} · PROOF ${String(p.id).padStart(2, '0')} OF ${allPuzzles.length}`;
      }

      dom.title.textContent = p.title;
      dom.challenge.textContent = p.challenge;

      const rec = p.isDaily ? store.daily[p.dateKey] : p.isEndless ? null : store.puzzles[p.id];
      if (rec) {
        dom.record.hidden = false;
        dom.record.textContent = `BEST: ${rec.bestMoves} (${rec.medal.toUpperCase()})`;
      } else {
        dom.record.hidden = true;
      }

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

      const hasNext = mode === 'endless' || (mode === 'chapters' && currentPuzzleIdx < allPuzzles.length - 1);
      dom.controlsDock.hidden = game.solved;
      dom.btnNext.hidden = !game.solved || !hasNext;
      dom.btnStampNext.hidden = !hasNext;
      dom.btnStampNext.textContent = mode === 'endless' ? 'Next Endless →' : 'Next Proof →';

      if (game.solved) {
        const medal = engine.getMedal(game.movesUsed, p.par, p.budget);
        const sealNames = {
          gold: 'GOLD · PAR',
          silver: 'SILVER',
          bronze: 'BRONZE',
          completed: 'PROVED',
        };
        const cleanTag = game.invalidAttempts === 0 && game.hintsUsed === 0 ? ' · Clean Proof!' : '';
        dom.stamp.hidden = false;
        dom.stampSeal.textContent = sealNames[medal] || 'PROVED';
        dom.stampHeading.textContent = `${p.title} Solved!`;
        dom.stampSummary.textContent =
          game.movesUsed <= p.par
            ? `Optimal ${game.movesUsed} moves (Par ${p.par})${cleanTag}`
            : `Completed in ${game.movesUsed} moves (Par ${p.par})${cleanTag}`;
        ui.renderCompletionStats(dom.stampStats, game, engine.formatDuration);
      } else {
        dom.stamp.hidden = true;
      }

      dom.a11y.textContent = `${game.lastFeedback.title}. ${game.lastFeedback.detail}`;
    }

    function selectChapter(chapterId) {
      mode = 'chapters';
      activeChapterId = chapterId;
      const firstInChapter = allPuzzles.findIndex((p) => p.chapterId === chapterId);
      currentPuzzleIdx = firstInChapter >= 0 ? firstInChapter : 0;
      store.prefs.lastMode = 'chapters';
      store.prefs.lastPuzzleId = allPuzzles[currentPuzzleIdx].id;
      storage.saveStore(store);
      game = engine.createGameState(allPuzzles[currentPuzzleIdx]);
      audio.playSelect();
      refresh();
    }

    function selectPuzzle(id) {
      const idx = allPuzzles.findIndex((p) => p.id === id);
      if (idx === -1) return;
      mode = 'chapters';
      currentPuzzleIdx = idx;
      activeChapterId = allPuzzles[idx].chapterId;
      store.prefs.lastMode = 'chapters';
      store.prefs.lastPuzzleId = id;
      storage.saveStore(store);
      game = engine.createGameState(allPuzzles[idx]);
      audio.playSelect();
      refresh();
    }

    function startDaily() {
      mode = 'daily';
      const dateKey = generator.formatDateKey();
      game = engine.createGameState(generator.generateDailyPuzzle(dateKey, dict));
      audio.playSelect();
      refresh();
    }

    function startEndless(nextSeed) {
      mode = 'endless';
      if (typeof nextSeed === 'number') endlessIndex = nextSeed;
      store.endless.currentIndex = endlessIndex;
      storage.saveStore(store);
      game = engine.createGameState(generator.generateEndlessPuzzle(endlessIndex, dict));
      audio.playSelect();
      refresh();
    }

    function handleLetterInput(letter) {
      if (game.solved) return;
      const res = engine.tryChangeLetter(game, game.selectedCell, letter, dict);
      if (res.ok) {
        if (res.solved) {
          const medal = engine.getMedal(game.movesUsed, game.puzzle.par, game.puzzle.budget);
          storage.recordPuzzleCompletion(store, game, medal);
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
      if (mode === 'endless') {
        startEndless(endlessIndex + 1);
      } else if (mode === 'chapters' && currentPuzzleIdx < allPuzzles.length - 1) {
        selectPuzzle(allPuzzles[currentPuzzleIdx + 1].id);
      }
    }

    dom.btnDaily.addEventListener('click', startDaily);
    dom.btnEndless.addEventListener('click', () => startEndless());
    dom.btnUndo.addEventListener('click', handleUndo);
    dom.btnRestart.addEventListener('click', handleRestart);
    dom.btnHint.addEventListener('click', handleHint);
    dom.btnNext.addEventListener('click', handleNext);
    dom.btnReplay.addEventListener('click', handleRestart);
    dom.btnStampNext.addEventListener('click', handleNext);

    dom.btnSound.addEventListener('click', () => {
      const nextMuted = !audio.isMuted();
      audio.setMuted(nextMuted);
      store.prefs.muted = nextMuted;
      storage.saveStore(store);
      dom.btnSound.setAttribute('aria-pressed', String(nextMuted));
      dom.soundLabel.textContent = nextMuted ? 'Sound: Off' : 'Sound: On';
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.isComposing) return;
      const key = ev.key;
      const code = ev.code;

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
      else if (key === 'Backspace') { ev.preventDefault(); handleUndo(); }
      else if (key === 'Enter' && game.solved) { ev.preventDefault(); handleNext(); }
      else if (key === '?') { ev.preventDefault(); handleHint(); }
    });

    refresh();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);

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
      btnChapters: document.getElementById('btn-chapters'),
      btnDaily: document.getElementById('btn-daily'),
      dailyBtnLabel: document.getElementById('daily-btn-label'),
      btnEndless: document.getElementById('btn-endless'),
      endlessBtnLabel: document.getElementById('endless-btn-label'),
      btnGuide: document.getElementById('btn-guide'),
      btnGuideInline: document.getElementById('btn-guide-inline'),
      btnGuideClose: document.getElementById('btn-guide-close'),
      guideDialog: document.getElementById('guide-dialog'),
      btnSound: document.getElementById('btn-sound'),
      soundLabel: document.getElementById('sound-label'),
      kicker: document.getElementById('puzzle-kicker'),
      modeTag: document.getElementById('mode-identity-tag'),
      title: document.getElementById('puzzle-title'),
      record: document.getElementById('puzzle-record'),
      challenge: document.getElementById('puzzle-challenge'),
      board: document.getElementById('board-grid'),
      boardGoals: document.getElementById('board-goal-strip'),
      feedbackBar: document.getElementById('feedback-bar'),
      feedbackBadge: document.getElementById('feedback-badge'),
      calloutMeta: document.getElementById('callout-meta'),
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
    dom.soundLabel.textContent = audio.isMuted() ? 'Audio: Off' : 'Audio: On';

    function refresh(anim) {
      const animOptions = anim || { animCell: null, animClass: '', animWave: false };
      const p = game.puzzle;
      const overall = storage.getOverallSummary(store, allPuzzles);
      const todayKey = generator.formatDateKey();
      const dailySolvedToday = Boolean(store.daily[todayKey]);

      document.body.dataset.mode = mode;
      dom.overall.textContent = `${overall.solved} / ${overall.total} PROOFS · ★${overall.gold}`;
      dom.btnChapters.classList.toggle('is-active', mode === 'chapters');
      dom.btnDaily.classList.toggle('is-active', mode === 'daily');
      dom.btnEndless.classList.toggle('is-active', mode === 'endless');
      dom.dailyBtnLabel.textContent = dailySolvedToday ? 'Daily ✓' : 'Daily';
      dom.endlessBtnLabel.textContent = overall.endlessSolved > 0 ? `Endless (${overall.endlessSolved})` : 'Endless';

      const chapterPuzzles = allPuzzles.filter((item) => item.chapterId === activeChapterId);
      ui.renderChapterTabs(dom.chapterTabs, chapters, activeChapterId, mode, store, allPuzzles, selectChapter);
      ui.renderPuzzleTabs(dom.tabs, chapterPuzzles, p.id, store, mode, selectPuzzle);

      if (mode === 'daily') {
        dom.kicker.textContent = `OFFLINE DAILY PROOF · ${p.dateKey}`;
        dom.modeTag.hidden = false;
        dom.modeTag.textContent = 'DAILY EDITION';
      } else if (mode === 'endless') {
        dom.kicker.textContent = `SEEDED PROOF #${endlessIndex}`;
        dom.modeTag.hidden = false;
        dom.modeTag.textContent = 'ENDLESS PRESS';
      } else {
        const ch = chapters.find((c) => c.id === p.chapterId);
        dom.kicker.textContent = `CH. ${p.chapterId} · ${ch ? ch.name.toUpperCase() : ''} · ${String(p.id).padStart(2, '0')} OF ${allPuzzles.length}`;
        dom.modeTag.hidden = true;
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
      dom.moveVal.className = 'move-value' + (game.overBudget ? ' over-budget' : game.movesUsed > p.par ? ' over-par' : '');
      dom.parVal.textContent = String(p.par);

      ui.renderBoard(dom.board, game, animOptions, (cellIdx) => {
        if (game.solved) return;
        game.selectedCell = cellIdx;
        audio.playSelect();
        refresh();
      });

      const words = engine.getCurrentWords(game);
      ui.renderBoardGoals(dom.boardGoals, words, game.lastFeedback, (w) => {
        if (game.solved) return;
        const firstUnmatched = w.cellIndices.find((idx) => game.state[idx] !== game.layout.cells[idx].target);
        game.selectedCell = firstUnmatched !== undefined ? firstUnmatched : w.cellIndices[0];
        audio.playSelect();
        refresh();
      });
      ui.renderTargetMiniGrid(dom.targetMini, game);
      ui.renderWordStatuses(dom.wordStatuses, words);
      ui.renderFeedback(
        dom.feedbackBar,
        dom.feedbackBadge,
        dom.calloutMeta,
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
        const cleanTag = game.invalidAttempts === 0 && game.hintsUsed === 0 ? ' · Clean Proof' : '';
        dom.stamp.hidden = false;
        dom.stampSeal.textContent = sealNames[medal] || 'PROVED';
        dom.stampHeading.textContent = `${p.title} Solved`;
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
          refresh({
            animCell: game.selectedCell,
            animClass: res.isPivotShift ? 'anim-pivot' : 'anim-pop',
            animWave: res.isPivotShift,
          });
        } else if (res.isPivotShift) {
          audio.playPivotShift();
          refresh({ animCell: game.selectedCell, animClass: 'anim-pivot', animWave: true });
        } else {
          audio.playValidStep();
          refresh({ animCell: game.selectedCell, animClass: 'anim-pop', animWave: false });
        }
      } else if (res.reason === 'invalid-word') {
        audio.playBlocked();
        refresh({ animCell: game.selectedCell, animClass: 'anim-shake', animWave: false });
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
        refresh({ animCell: game.selectedCell, animClass: 'anim-pop', animWave: false });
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

    function openGuide() {
      if (dom.guideDialog && typeof dom.guideDialog.showModal === 'function') {
        dom.guideDialog.showModal();
      }
    }

    function closeGuide() {
      if (dom.guideDialog && dom.guideDialog.open) {
        dom.guideDialog.close();
      }
    }

    dom.btnChapters.addEventListener('click', () => selectChapter(activeChapterId));
    dom.btnDaily.addEventListener('click', startDaily);
    dom.btnEndless.addEventListener('click', () => startEndless());
    dom.btnGuide.addEventListener('click', openGuide);
    dom.btnGuideInline.addEventListener('click', openGuide);
    dom.btnGuideClose.addEventListener('click', closeGuide);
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
      dom.soundLabel.textContent = nextMuted ? 'Audio: Off' : 'Audio: On';
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.isComposing) return;
      if (dom.guideDialog && dom.guideDialog.open) {
        if (ev.key === 'Escape') closeGuide();
        return;
      }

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

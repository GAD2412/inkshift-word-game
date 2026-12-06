(function (root) {
  'use strict';

  function boot() {
    const dict = root.InkshiftDict.createDictionary(root.INKSHIFT_DICT_DATA);
    const chapters = root.InkshiftPuzzles.CHAPTERS;
    const allPuzzles = root.InkshiftPuzzles.CURATED_PUZZLES;
    const commModule = root.InkshiftCommissions;
    const openCommissions = commModule ? commModule.OPEN_COMMISSIONS : [];
    const pressRuns = commModule && commModule.PRESS_RUNS ? commModule.PRESS_RUNS : [];
    const generator = root.InkshiftGenerator;
    const engine = root.InkshiftEngine;
    const storage = root.InkshiftStorage;
    const audio = root.InkshiftAudio;
    const ui = root.InkshiftRender;

    const store = storage.loadStore();
    if (commModule && root.InkshiftSolver && storage.revalidateOpenStore) {
      storage.revalidateOpenStore(store, openCommissions, root.InkshiftSolver, commModule.evaluateOpenBoard);
    }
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
    let currentOpenIdx = 0;
    let currentPressIdx = 0;
    let endlessIndex = store.endless.currentIndex || 1;
    let showPreview = store.prefs.showPreview !== false;
    let showGuides = store.prefs.showGuides !== false;
    let hoverPreview = null;
    let game = null;

    if (qMode === 'daily') {
      mode = 'daily';
      game = engine.createGameState(generator.generateDailyPuzzle(qDate || generator.formatDateKey(), dict));
    } else if (qMode === 'endless') {
      mode = 'endless';
      endlessIndex = qSeed > 0 ? qSeed : endlessIndex;
      game = engine.createGameState(generator.generateEndlessPuzzle(endlessIndex, dict));
    } else if (qMode === 'pressrun' && pressRuns.length > 0) {
      mode = 'pressrun';
      game = engine.createGameState(pressRuns[0]);
    } else if (qMode === 'open' && openCommissions.length > 0) {
      mode = 'open';
      game = engine.createGameState(openCommissions[0]);
    } else {
      const targetId = qPuzzle > 0 ? qPuzzle : (store.prefs.lastPuzzleId || 1);
      const foundIdx = allPuzzles.findIndex((p) => p.id === targetId);
      currentPuzzleIdx = foundIdx >= 0 ? foundIdx : 0;
      activeChapterId = allPuzzles[currentPuzzleIdx].chapterId;
      game = engine.createGameState(allPuzzles[currentPuzzleIdx]);
    }

    const dom = {
      overall: document.getElementById('overall-progress'),
      brandTagline: document.getElementById('brand-tagline'),
      chapterTabs: document.getElementById('chapter-tabs'),
      tabs: document.getElementById('puzzle-tabs'),
      moveVal: document.getElementById('move-value'),
      parVal: document.getElementById('par-value'),
      btnChapters: document.getElementById('btn-chapters'),
      btnPressRun: document.getElementById('btn-pressrun'),
      pressRunBtnLabel: document.getElementById('pressrun-btn-label'),
      btnOpen: document.getElementById('btn-open'),
      openBtnLabel: document.getElementById('open-btn-label'),
      btnDaily: document.getElementById('btn-daily'),
      dailyBtnLabel: document.getElementById('daily-btn-label'),
      btnEndless: document.getElementById('btn-endless'),
      endlessBtnLabel: document.getElementById('endless-btn-label'),
      btnGuide: document.getElementById('btn-guide'),
      btnGuideClose: document.getElementById('btn-guide-close'),
      guideDialog: document.getElementById('guide-dialog'),
      btnProofs: document.getElementById('btn-proofs'),
      proofsBadge: document.getElementById('proofs-badge'),
      collectionDialog: document.getElementById('collection-dialog'),
      collectionRank: document.getElementById('collection-rank'),
      collectionMilestones: document.getElementById('collection-milestones'),
      collectionGrid: document.getElementById('collection-grid'),
      btnCollectionClose: document.getElementById('btn-collection-close'),
      lexiconDialog: document.getElementById('lexicon-dialog'),
      lexiconTitle: document.getElementById('lexicon-title'),
      lexiconDesc: document.getElementById('lexicon-desc'),
      lexiconWords: document.getElementById('lexicon-words'),
      btnLexiconClose: document.getElementById('btn-lexicon-close'),
      btnSound: document.getElementById('btn-sound'),
      soundLabel: document.getElementById('sound-label'),
      kicker: document.getElementById('puzzle-kicker'),
      modeTag: document.getElementById('mode-identity-tag'),
      title: document.getElementById('puzzle-title'),
      record: document.getElementById('puzzle-record'),
      challenge: document.getElementById('puzzle-challenge'),
      onboardBanner: document.getElementById('onboard-banner'),
      pressRunStrip: document.getElementById('pressrun-strip'),
      board: document.getElementById('board-grid'),
      boardGoals: document.getElementById('board-goal-strip'),
      feedbackBar: document.getElementById('feedback-bar'),
      feedbackBadge: document.getElementById('feedback-badge'),
      calloutMeta: document.getElementById('callout-meta'),
      feedbackTitle: document.getElementById('feedback-title'),
      feedbackDetail: document.getElementById('feedback-detail'),
      feedbackWords: document.getElementById('feedback-words'),
      wordNoteBar: document.getElementById('word-note-bar'),
      tray: document.getElementById('letter-tray'),
      controlsDock: document.getElementById('controls-dock'),
      btnUndo: document.getElementById('btn-undo'),
      btnRestart: document.getElementById('btn-restart'),
      btnHint: document.getElementById('btn-hint'),
      btnPreview: document.getElementById('btn-preview'),
      btnGuides: document.getElementById('btn-guides'),
      btnNext: document.getElementById('btn-next'),
      stamp: document.getElementById('completion-stamp'),
      stampSeal: document.getElementById('stamp-seal'),
      stampHeading: document.getElementById('stamp-heading'),
      stampSummary: document.getElementById('stamp-summary'),
      stampStats: document.getElementById('stamp-stats'),
      btnReplay: document.getElementById('btn-replay'),
      btnStampNext: document.getElementById('btn-stamp-next'),
      targetSectionTitle: document.getElementById('target-section-title'),
      targetSplit: document.getElementById('target-split'),
      openSpecPanel: document.getElementById('open-spec-panel'),
      targetMini: document.getElementById('target-mini-grid'),
      wordStatuses: document.getElementById('word-status-list'),
      trailCount: document.getElementById('trail-count'),
      trailList: document.getElementById('trail-list'),
      a11y: document.getElementById('a11y-status'),
    };

    dom.btnSound.setAttribute('aria-pressed', String(audio.isMuted()));
    dom.soundLabel.textContent = audio.isMuted() ? 'Audio: Off' : 'Audio: On';

    function getOnboardingStep() {
      if (mode === 'pressrun' && game.puzzle.id === 'PR-1' && !game.solved && game.movesUsed === 0 && Object.keys(store.pressRuns || {}).length === 0) {
        return {
          cell: 1,
          text: 'Press Run: Same board stays alive for all 3 orders under 1 move budget — plan ahead before locking Order 1.',
        };
      }
      if (mode === 'open' && game.puzzle.id === 'OP-1' && !game.solved && game.movesUsed === 0 && Object.keys(store.open || {}).length === 0) {
        return {
          cell: 1,
          text: 'Open Press: Turn CAT into another Animal & MAP into an Object — change the ❖ Brass Pivot to print a proof.',
        };
      }
      if (mode !== 'chapters' || game.puzzle.id !== 1 || store.puzzles[1] || game.solved) return null;
      if (game.movesUsed === 0 && game.state === 'CATMP') {
        return { cell: 0, text: 'Step 1: Type H on tile C (CAT → HAT), or hover a key to preview.' };
      }
      if (game.movesUsed === 1 && game.state === 'HATMP') {
        return { cell: 4, text: 'Step 2: Click P (bottom) and type X (MAP → MAX) to unlock the pivot.' };
      }
      if (game.movesUsed === 2 && game.state === 'HATMX') {
        return { cell: 1, text: 'Step 3: Swing ❖ Brass Pivot A → I to shift both words in 1 move!' };
      }
      return null;
    }

    function refresh(anim) {
      const animOptions = anim || { animCell: null, animClass: '', animWave: false };
      const p = game.puzzle;
      const overall = storage.getOverallSummary(store, allPuzzles);
      const todayKey = generator.formatDateKey();
      const dailySolvedToday = Boolean(store.daily[todayKey]);

      document.documentElement.dataset.mode = mode;
      document.body.dataset.mode = mode;
      if (dom.brandTagline) {
        dom.brandTagline.textContent =
          mode === 'pressrun'
            ? 'One board. Three orders. Every letter matters.'
            : 'One letter. Two words. One move.';
      }
      if (dom.proofsBadge) {
        dom.proofsBadge.textContent = String(overall.openDiscoveries || 0);
      }
      dom.overall.textContent =
        mode === 'pressrun'
          ? `${overall.pressRunSolved || 0}/${pressRuns.length} RUNS`
          : mode === 'open'
          ? `${overall.openDiscoveries || 0} FOUND · ${overall.openSolved || 0}/${openCommissions.length} OPEN`
          : `${overall.solved}/${overall.total} PROOFS`;
      dom.btnChapters.classList.toggle('is-active', mode === 'chapters');
      if (dom.btnPressRun) dom.btnPressRun.classList.toggle('is-active', mode === 'pressrun');
      dom.btnOpen.classList.toggle('is-active', mode === 'open');
      dom.btnDaily.classList.toggle('is-active', mode === 'daily');
      dom.btnEndless.classList.toggle('is-active', mode === 'endless');
      if (dom.pressRunBtnLabel) {
        dom.pressRunBtnLabel.textContent = overall.pressRunSolved > 0 ? `Press Run (${overall.pressRunSolved})` : 'Press Run';
      }
      dom.openBtnLabel.textContent = overall.openSolved > 0 ? `Open Press (${overall.openSolved})` : 'Open Press';
      dom.dailyBtnLabel.textContent = dailySolvedToday ? 'Daily ✓' : 'Daily';
      dom.endlessBtnLabel.textContent = overall.endlessSolved > 0 ? `Endless (${overall.endlessSolved})` : 'Endless';
      dom.btnPreview.setAttribute('aria-pressed', String(showPreview));
      dom.btnPreview.textContent = showPreview ? 'Preview: On' : 'Preview: Off';
      dom.btnGuides.hidden = game.isOpen || game.isPressRun;
      dom.btnGuides.setAttribute('aria-pressed', String(showGuides));
      dom.btnGuides.textContent = showGuides ? 'Guides: On' : 'Guides: Off';

      if (mode === 'pressrun') {
        ui.renderPressRunTabs(dom.chapterTabs, pressRuns, p.id, store, selectPressRun);
        dom.tabs.replaceChildren();
      } else if (mode === 'open') {
        ui.renderOpenCommissionTabs(dom.chapterTabs, openCommissions, p.id, store, selectOpenCommission);
        dom.tabs.replaceChildren();
      } else {
        const chapterPuzzles = allPuzzles.filter((item) => item.chapterId === activeChapterId);
        ui.renderChapterTabs(dom.chapterTabs, chapters, activeChapterId, mode, store, allPuzzles, selectChapter);
        ui.renderPuzzleTabs(dom.tabs, chapterPuzzles, p.id, store, mode, selectPuzzle);
      }

      if (mode === 'pressrun') {
        dom.kicker.textContent = `PRESS RUN · ${p.id} · ${p.variation.toUpperCase()}`;
        dom.modeTag.hidden = false;
        dom.modeTag.textContent = '3-ORDER SHIFT';
      } else if (mode === 'open') {
        dom.kicker.textContent = `OPEN PRESS · ${p.id} · ${p.variation.toUpperCase()} COMMISSION`;
        dom.modeTag.hidden = false;
        dom.modeTag.textContent = 'MULTI-GOAL';
      } else if (mode === 'daily') {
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

      const rec = mode === 'pressrun'
        ? (store.pressRuns && store.pressRuns[p.id])
        : mode === 'open'
        ? (store.open && store.open[p.id])
        : p.isDaily ? store.daily[p.dateKey] : p.isEndless ? null : store.puzzles[p.id];
      if (rec) {
        dom.record.hidden = false;
        const extra = mode === 'open' && rec.discoveredStates ? ` · ${rec.discoveredStates.length} FOUND` : '';
        dom.record.textContent = `BEST: ${rec.bestMoves} (${rec.medal.toUpperCase()})${extra}`;
      } else {
        dom.record.hidden = true;
      }

      dom.moveVal.textContent = `${game.movesUsed} / ${p.budget}`;
      dom.moveVal.className = 'move-value' + (game.overBudget ? ' over-budget' : game.movesUsed > p.par ? ' over-par' : '');
      dom.parVal.textContent = String(p.par);

      const onboard = getOnboardingStep();
      if (onboard) {
        dom.onboardBanner.hidden = false;
        dom.onboardBanner.textContent = onboard.text;
      } else {
        dom.onboardBanner.hidden = true;
      }

      if (dom.pressRunStrip) {
        if (game.isPressRun && ui.renderPressRunStrip) {
          dom.pressRunStrip.hidden = false;
          ui.renderPressRunStrip(dom.pressRunStrip, game);
        } else {
          dom.pressRunStrip.hidden = true;
        }
      }

      ui.renderBoard(
        dom.board,
        game,
        { ...animOptions, showGuides, onboardCell: onboard ? onboard.cell : null },
        (cellIdx) => {
          if (game.solved) return;
          hoverPreview = null;
          game.selectedCell = cellIdx;
          audio.playSelect();
          refresh();
        }
      );

      const words = engine.getCurrentWords(game);
      ui.renderBoardGoals(
        dom.boardGoals,
        game,
        words,
        game.lastFeedback,
        (w) => {
          if (game.solved) return;
          const firstUnmatched = w.cellIndices.find((idx) => game.state[idx] !== game.layout.cells[idx].target);
          game.selectedCell = firstUnmatched !== undefined ? firstUnmatched : w.cellIndices[0];
          audio.playSelect();
          refresh();
        },
        hoverPreview
      );

      if (game.isPressRun) {
        dom.targetSectionTitle.textContent = '3-ORDER QUEUE';
        dom.targetSplit.hidden = true;
        dom.openSpecPanel.hidden = false;
        ui.renderPressRunQueue(dom.openSpecPanel, game, openLexicon);
      } else if (game.isOpen) {
        dom.targetSectionTitle.textContent = 'COMMISSION SPEC';
        dom.targetSplit.hidden = true;
        dom.openSpecPanel.hidden = false;
        ui.renderOpenSpecPanel(dom.openSpecPanel, game, store, openLexicon, openCollection);
      } else {
        dom.targetSectionTitle.textContent = 'TARGET PROOF';
        dom.targetSplit.hidden = false;
        dom.openSpecPanel.hidden = true;
        ui.renderTargetMiniGrid(dom.targetMini, game);
        ui.renderWordStatuses(dom.wordStatuses, words);
      }

      ui.renderFeedback(
        dom.feedbackBar,
        dom.feedbackBadge,
        dom.calloutMeta,
        dom.feedbackTitle,
        dom.feedbackDetail,
        dom.feedbackWords,
        dom.wordNoteBar,
        game.lastFeedback
      );
      ui.renderLetterTray(dom.tray, game, handleLetterInput, (ch) => {
        if (!showPreview || game.solved || !ch) {
          if (hoverPreview !== null) {
            hoverPreview = null;
            ui.renderBoardGoals(dom.boardGoals, game, words, game.lastFeedback, null, null);
          }
          return;
        }
        if (ch === game.state[game.selectedCell]) return;
        hoverPreview = engine.buildCandidateWordsForCell(game, game.selectedCell, ch, dict);
        ui.renderBoardGoals(dom.boardGoals, game, words, game.lastFeedback, null, hoverPreview);
      });
      ui.renderProofTrail(dom.trailList, dom.trailCount, game);

      dom.btnUndo.disabled = game.history.length === 0;

      const hasNext =
        mode === 'endless' ||
        (mode === 'chapters' && currentPuzzleIdx < allPuzzles.length - 1) ||
        (mode === 'pressrun' && currentPressIdx < pressRuns.length - 1) ||
        (mode === 'open' && currentOpenIdx < openCommissions.length - 1);
      dom.controlsDock.hidden = game.solved;
      dom.btnNext.hidden = !game.solved || !hasNext;
      dom.btnStampNext.hidden = !hasNext;
      dom.btnStampNext.textContent = mode === 'endless' ? 'Next Endless →' : mode === 'pressrun' ? 'Next Run →' : mode === 'open' ? 'Next Commission →' : 'Next Proof →';
      dom.btnReplay.textContent = mode === 'open' ? 'Try Another Route' : 'Replay';

      if (game.solved) {
        const medal = engine.getMedal(game.movesUsed, p.par, p.budget);
        const sealNames = {
          gold: 'GOLD · PAR',
          silver: 'SILVER',
          bronze: 'BRONZE',
          completed: 'PROVED',
        };
        const cleanTag = game.invalidAttempts === 0 && game.hintsUsed === 0 ? ' · Clean Proof' : '';
        const openDiscoveryTag = game.isOpen && store._lastOpenDiscovery && store._lastOpenDiscovery.commissionId === p.id
          ? (store._lastOpenDiscovery.isNew ? ' · NEW PROOF COLLECTED' : ' · Already in Proof Book')
          : '';
        const pressSeqTag = game.isPressRun && Array.isArray(game.fulfilledOrders)
          ? game.fulfilledOrders.map((o) => o.words.join('×')).join(' → ')
          : '';
        dom.stamp.hidden = false;
        dom.stampSeal.textContent = sealNames[medal] || 'PROVED';
        dom.stampHeading.textContent = game.isPressRun
          ? `${p.title}: ${pressSeqTag}`
          : game.isOpen
          ? `${p.title}: ${game.openEval.words.join(' × ')}`
          : `${p.title} Solved`;
        dom.stampSummary.textContent =
          (game.movesUsed <= p.par
            ? `Optimal ${game.movesUsed} moves (Par ${p.par})${cleanTag}`
            : `Completed in ${game.movesUsed} moves (Par ${p.par})${cleanTag}`) + openDiscoveryTag;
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
          if ((game.isOpen || game.isPressRun) && audio.playProofStamp) {
            audio.playProofStamp();
          } else {
            audio.playSolved();
          }
          refresh({
            animCell: game.selectedCell,
            animClass: res.isPivotShift ? 'anim-pivot' : 'anim-pop',
            animWave: res.isPivotShift,
          });
        } else if (res.orderStamped) {
          if (audio.playOrderPrinted) audio.playOrderPrinted();
          else audio.playPivotShift();
          refresh({ animCell: game.selectedCell, animClass: 'anim-pivot', animWave: true });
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

    function selectPressRun(id) {
      const idx = pressRuns.findIndex((r) => r.id === id);
      currentPressIdx = idx >= 0 ? idx : 0;
      mode = 'pressrun';
      hoverPreview = null;
      game = engine.createGameState(pressRuns[currentPressIdx]);
      audio.playSelect();
      refresh();
    }

    function selectOpenCommission(id) {
      const idx = openCommissions.findIndex((c) => c.id === id);
      currentOpenIdx = idx >= 0 ? idx : 0;
      mode = 'open';
      hoverPreview = null;
      game = engine.createGameState(openCommissions[currentOpenIdx]);
      audio.playSelect();
      refresh();
    }

    function openLexicon(catKey) {
      if (!commModule || !dom.lexiconDialog) return;
      let title = '';
      let desc = '';
      let wordsPool = [];
      if (catKey === 'THEMED') {
        title = 'Themed Words (Animal, Object, Nature)';
        desc = 'Any valid word from Animal, Object, or Nature counts toward the 3-themed-word goal.';
        wordsPool = [
          ...commModule.CATEGORIES.ANIMAL.words,
          ...commModule.CATEGORIES.OBJECT.words,
          ...commModule.CATEGORIES.NATURE.words,
        ];
      } else if (commModule.CATEGORIES[catKey]) {
        const cat = commModule.CATEGORIES[catKey];
        title = `${cat.name} Lexicon`;
        desc = cat.desc;
        wordsPool = cat.words;
      } else {
        return;
      }
      const targetLen = game.layout.words[0] ? game.layout.words[0].length : 3;
      const filtered = wordsPool.filter((w) => w.length === targetLen || targetLen > 4);
      const list = Array.from(new Set(filtered.length > 0 ? filtered : wordsPool)).sort();
      dom.lexiconTitle.textContent = `${title} (${list.length} words)`;
      dom.lexiconDesc.textContent = desc;
      dom.lexiconWords.replaceChildren();
      for (const w of list) {
        const span = document.createElement('span');
        span.className = 'lexicon-chip';
        span.textContent = w;
        dom.lexiconWords.appendChild(span);
      }
      if (typeof dom.lexiconDialog.showModal === 'function') dom.lexiconDialog.showModal();
    }

    function closeLexicon() {
      if (dom.lexiconDialog && dom.lexiconDialog.open) dom.lexiconDialog.close();
    }

    function openCollection() {
      if (!dom.collectionDialog || !storage.getOpenCollectionSummary) return;
      const summary = storage.getOpenCollectionSummary(store, openCommissions);
      ui.renderProofCollection(
        dom.collectionRank,
        dom.collectionMilestones,
        dom.collectionGrid,
        summary,
        (commId) => {
          closeCollection();
          selectOpenCommission(commId);
        }
      );
      if (typeof dom.collectionDialog.showModal === 'function') dom.collectionDialog.showModal();
    }

    function closeCollection() {
      if (dom.collectionDialog && dom.collectionDialog.open) dom.collectionDialog.close();
    }

    function handleNext() {
      if (mode === 'endless') {
        startEndless(endlessIndex + 1);
      } else if (mode === 'pressrun' && currentPressIdx < pressRuns.length - 1) {
        selectPressRun(pressRuns[currentPressIdx + 1].id);
      } else if (mode === 'open' && currentOpenIdx < openCommissions.length - 1) {
        selectOpenCommission(openCommissions[currentOpenIdx + 1].id);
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
    if (dom.btnPressRun) {
      dom.btnPressRun.addEventListener('click', () => selectPressRun(pressRuns[currentPressIdx] ? pressRuns[currentPressIdx].id : 'PR-1'));
    }
    dom.btnOpen.addEventListener('click', () => selectOpenCommission(openCommissions[currentOpenIdx] ? openCommissions[currentOpenIdx].id : 'OP-1'));
    dom.btnDaily.addEventListener('click', startDaily);
    dom.btnEndless.addEventListener('click', () => startEndless());
    dom.btnGuide.addEventListener('click', openGuide);
    dom.btnGuideClose.addEventListener('click', closeGuide);
    if (dom.btnProofs) dom.btnProofs.addEventListener('click', openCollection);
    if (dom.btnCollectionClose) dom.btnCollectionClose.addEventListener('click', closeCollection);
    dom.btnLexiconClose.addEventListener('click', closeLexicon);
    dom.btnPreview.addEventListener('click', () => {
      showPreview = !showPreview;
      hoverPreview = null;
      store.prefs.showPreview = showPreview;
      storage.saveStore(store);
      refresh();
    });
    dom.btnGuides.addEventListener('click', () => {
      showGuides = !showGuides;
      store.prefs.showGuides = showGuides;
      storage.saveStore(store);
      refresh();
    });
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
      if (dom.collectionDialog && dom.collectionDialog.open) {
        if (ev.key === 'Escape') closeCollection();
        return;
      }
      if (dom.lexiconDialog && dom.lexiconDialog.open) {
        if (ev.key === 'Escape') closeLexicon();
        return;
      }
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
        hoverPreview = null;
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

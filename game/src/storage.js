(function (root) {
  'use strict';

  const STORAGE_KEY = 'inkshift_save_v1';
  const MEDAL_RANK = { gold: 4, silver: 3, bronze: 2, completed: 1 };

  function defaultStore() {
    return {
      version: 1,
      puzzles: {},
      open: {},
      daily: {},
      endless: { solvedCount: 0, goldCount: 0, currentIndex: 1 },
      prefs: { muted: false, lastMode: 'chapters', lastPuzzleId: 1, showGuides: true, showPreview: true },
    };
  }

  function loadStore(storageObj) {
    const ls = storageObj || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!ls) return defaultStore();
    try {
      const raw = ls.getItem(STORAGE_KEY);
      if (!raw) return defaultStore();
      const parsed = JSON.parse(raw);
      return {
        ...defaultStore(),
        ...parsed,
        puzzles: parsed.puzzles || {},
        open: parsed.open || {},
        daily: parsed.daily || {},
        endless: { ...defaultStore().endless, ...(parsed.endless || {}) },
        prefs: { ...defaultStore().prefs, ...(parsed.prefs || {}) },
      };
    } catch {
      return defaultStore();
    }
  }

  function saveStore(store, storageObj) {
    const ls = storageObj || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!ls) return false;
    try {
      ls.setItem(STORAGE_KEY, JSON.stringify(store));
      return true;
    } catch {
      return false;
    }
  }

  function isBetterRecord(prev, nextMoves, nextMedal, nextTimeMs) {
    if (!prev) return true;
    const prevRank = MEDAL_RANK[prev.medal] || 0;
    const nextRank = MEDAL_RANK[nextMedal] || 0;
    if (nextRank !== prevRank) return nextRank > prevRank;
    if (nextMoves !== prev.bestMoves) return nextMoves < prev.bestMoves;
    return typeof nextTimeMs === 'number' && typeof prev.bestTimeMs === 'number' && nextTimeMs < prev.bestTimeMs;
  }

  function recordPuzzleCompletion(store, game, medal, storageObj) {
    const p = game.puzzle;
    const summary = {
      bestMoves: game.movesUsed,
      bestTimeMs: game.elapsedMs,
      medal,
      cleanProof: game.invalidAttempts === 0 && game.hintsUsed === 0,
      pivotShifts: game.pivotShifts,
      solvedAt: Date.now(),
    };

    if (p.mode === 'open') {
      const prev = store.open[p.id];
      const discoveredStates = prev && Array.isArray(prev.discoveredStates) ? [...prev.discoveredStates] : [];
      const discoveredWords = prev && Array.isArray(prev.discoveredWords) ? [...prev.discoveredWords] : [];
      if (!discoveredStates.includes(game.state)) {
        discoveredStates.push(game.state);
        if (game.openEval && Array.isArray(game.openEval.words)) {
          discoveredWords.push(game.openEval.words.join(' × '));
        }
      }
      const nextBest = isBetterRecord(prev, summary.bestMoves, medal, summary.bestTimeMs) ? summary : prev;
      store.open[p.id] = {
        ...nextBest,
        discoveredStates,
        discoveredWords,
      };
    } else if (p.isDaily) {
      const prev = store.daily[p.dateKey];
      if (isBetterRecord(prev, summary.bestMoves, medal, summary.bestTimeMs)) {
        store.daily[p.dateKey] = summary;
      }
    } else if (p.isEndless) {
      store.endless.solvedCount += 1;
      if (medal === 'gold') store.endless.goldCount += 1;
    } else {
      const prev = store.puzzles[p.id];
      if (isBetterRecord(prev, summary.bestMoves, medal, summary.bestTimeMs)) {
        store.puzzles[p.id] = summary;
      }
    }
    saveStore(store, storageObj);
    return store;
  }

  function getChapterSummary(store, chapterId, allPuzzles) {
    const items = allPuzzles.filter((p) => p.chapterId === chapterId);
    let solved = 0;
    let gold = 0;
    for (const p of items) {
      const rec = store.puzzles[p.id];
      if (rec) {
        solved += 1;
        if (rec.medal === 'gold') gold += 1;
      }
    }
    return { total: items.length, solved, gold };
  }

  function getOverallSummary(store, allPuzzles) {
    let solved = 0;
    let gold = 0;
    for (const p of allPuzzles) {
      const rec = store.puzzles[p.id];
      if (rec) {
        solved += 1;
        if (rec.medal === 'gold') gold += 1;
      }
    }
    const openSolved = Object.keys(store.open || {}).length;
    const openDiscoveries = Object.values(store.open || {}).reduce(
      (acc, r) => acc + (Array.isArray(r.discoveredStates) ? r.discoveredStates.length : 1),
      0
    );
    return {
      total: allPuzzles.length,
      solved,
      gold,
      openSolved,
      openDiscoveries,
      dailySolved: Object.keys(store.daily).length,
      endlessSolved: store.endless.solvedCount,
    };
  }

  root.InkshiftStorage = {
    STORAGE_KEY,
    loadStore,
    saveStore,
    recordPuzzleCompletion,
    getChapterSummary,
    getOverallSummary,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      STORAGE_KEY,
      loadStore,
      saveStore,
      recordPuzzleCompletion,
      getChapterSummary,
      getOverallSummary,
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);

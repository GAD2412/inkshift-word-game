(function (root) {
  'use strict';

  const STORAGE_KEY = 'inkshift_save_v1';
  const MEDAL_RANK = { gold: 4, silver: 3, bronze: 2, completed: 1 };

  function defaultStore() {
    return {
      version: 1,
      puzzles: {},
      open: {},
      pressRuns: {},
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
        pressRuns: parsed.pressRuns || {},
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
      const proofs = prev && prev.proofs ? { ...prev.proofs } : {};
      const wordsLabel = game.openEval && Array.isArray(game.openEval.words)
        ? game.openEval.words.join(' × ')
        : '';
      const isNewDiscovery = !discoveredStates.includes(game.state);
      if (isNewDiscovery) {
        discoveredStates.push(game.state);
        if (wordsLabel) discoveredWords.push(wordsLabel);
      }
      const prevProof = proofs[game.state];
      if (!prevProof || isBetterRecord(prevProof, summary.bestMoves, medal, summary.bestTimeMs)) {
        proofs[game.state] = {
          words: wordsLabel || (prevProof ? prevProof.words : ''),
          bestMoves: summary.bestMoves,
          bestTimeMs: summary.bestTimeMs,
          medal,
          cleanProof: summary.cleanProof,
          discoveredAt: prevProof ? prevProof.discoveredAt : summary.solvedAt,
        };
      }
      const nextBest = isBetterRecord(prev, summary.bestMoves, medal, summary.bestTimeMs) ? summary : prev;
      store.open[p.id] = {
        ...nextBest,
        discoveredStates,
        discoveredWords,
        proofs,
        legacyProofs: prev && prev.legacyProofs ? prev.legacyProofs : undefined,
      };
      store._lastOpenDiscovery = { isNew: isNewDiscovery, commissionId: p.id, state: game.state, words: wordsLabel };
    } else if (p.mode === 'pressrun') {
      const prev = store.pressRuns[p.id];
      const seqLabel = Array.isArray(game.fulfilledOrders)
        ? game.fulfilledOrders.map((o) => o.words.join(' × ')).join(' → ')
        : '';
      const sequences = prev && Array.isArray(prev.sequences) ? [...prev.sequences] : [];
      const isNewSeq = Boolean(seqLabel) && !sequences.includes(seqLabel);
      if (isNewSeq) sequences.push(seqLabel);
      const nextBest = isBetterRecord(prev, summary.bestMoves, medal, summary.bestTimeMs) ? summary : prev;
      store.pressRuns[p.id] = {
        ...nextBest,
        sequences,
      };
      store._lastPressRunResult = { isNew: isNewSeq, runId: p.id, sequence: seqLabel };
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

  const MASTER_MILESTONES = [
    { id: 'apprentice', title: 'Apprentice Printer', desc: '1+ Open Press proof printed', minProofs: 1, minCommissions: 1 },
    { id: 'explorer', title: 'Route Explorer', desc: '3+ proofs across 2+ commissions', minProofs: 3, minCommissions: 2 },
    { id: 'journeyman', title: 'Journeyman Typesetter', desc: '6+ proofs across 4+ commissions', minProofs: 6, minCommissions: 4 },
    { id: 'master', title: 'Master Printer', desc: '10+ proofs across all 6 commissions', minProofs: 10, minCommissions: 6 },
  ];

  function revalidateOpenStore(store, commissions, solver, evaluateOpenBoard, storageObj) {
    if (!store || !store.open || !solver || !evaluateOpenBoard) return store;
    let changed = false;
    const commMap = new Map(commissions.map((c) => [c.id, c]));

    for (const [id, rec] of Object.entries(store.open)) {
      const comm = commMap.get(id);
      if (!comm || !rec) continue;
      const layout = solver.compileBoardLayout({
        id: comm.id,
        rows: comm.rows,
        cols: comm.cols,
        words: comm.words.map((w) => ({ ...w, target: w.start })),
      });
      const states = Array.isArray(rec.discoveredStates) ? rec.discoveredStates : [];
      const words = Array.isArray(rec.discoveredWords) ? rec.discoveredWords : [];
      const oldProofs = rec.proofs || {};
      const validStates = [];
      const validWords = [];
      const validProofs = {};
      const legacyProofs = { ...(rec.legacyProofs || {}) };

      for (let i = 0; i < states.length; i++) {
        const st = states[i];
        const wLabel = words[i] || (oldProofs[st] ? oldProofs[st].words : '');
        const ev = st && st.length === layout.cells.length ? evaluateOpenBoard(comm, st, layout) : null;
        if (ev && ev.solved) {
          validStates.push(st);
          const actualWords = ev.words.join(' × ');
          validWords.push(actualWords);
          if (oldProofs[st]) {
            validProofs[st] = { ...oldProofs[st], words: actualWords };
          } else {
            validProofs[st] = { words: actualWords, bestMoves: rec.bestMoves || null, medal: rec.medal || null, bestTimeMs: rec.bestTimeMs ?? null, cleanProof: Boolean(rec.cleanProof) };
            changed = true;
          }
        } else {
          changed = true;
          legacyProofs[st] = oldProofs[st] || { words: wLabel, legacy: true };
        }
      }

      if (validStates.length !== states.length || changed) {
        if (validStates.length === 0) {
          delete store.open[id];
        } else {
          store.open[id] = {
            ...rec,
            discoveredStates: validStates,
            discoveredWords: validWords,
            proofs: validProofs,
            legacyProofs: Object.keys(legacyProofs).length ? legacyProofs : undefined,
          };
        }
      }
    }
    if (changed && storageObj !== false) saveStore(store, storageObj);
    return store;
  }

  function getOpenCollectionSummary(store, commissions) {
    let totalProofs = 0;
    let solvedCommissions = 0;
    const perCommission = commissions.map((c) => {
      const rec = store.open && store.open[c.id];
      const states = rec && Array.isArray(rec.discoveredStates) ? rec.discoveredStates : [];
      const proofsMap = rec && rec.proofs ? rec.proofs : {};
      const items = states.map((st, idx) => {
        const p = proofsMap[st] || {};
        return {
          state: st,
          words: p.words || (rec.discoveredWords && rec.discoveredWords[idx]) || st,
          bestMoves: p.bestMoves ?? (idx === 0 ? rec.bestMoves : null),
          bestTimeMs: p.bestTimeMs ?? (idx === 0 ? rec.bestTimeMs : null),
          medal: p.medal || (idx === 0 ? rec.medal : null),
          cleanProof: Boolean(p.cleanProof),
        };
      });
      if (items.length > 0) solvedCommissions += 1;
      totalProofs += items.length;
      return { commission: c, count: items.length, bestMoves: rec ? rec.bestMoves : null, bestMedal: rec ? rec.medal : null, items };
    });

    const milestones = MASTER_MILESTONES.map((m) => ({
      ...m,
      unlocked: totalProofs >= m.minProofs && solvedCommissions >= m.minCommissions,
    }));
    const currentRank = [...milestones].reverse().find((m) => m.unlocked) || null;

    return { totalProofs, solvedCommissions, totalCommissions: commissions.length, perCommission, milestones, currentRank };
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
    const pressRunSolved = Object.keys(store.pressRuns || {}).length;
    const openDiscoveries = Object.values(store.open || {}).reduce(
      (acc, r) => acc + (Array.isArray(r.discoveredStates) ? r.discoveredStates.length : 0),
      0
    );
    return {
      total: allPuzzles.length,
      solved,
      gold,
      openSolved,
      pressRunSolved,
      openDiscoveries,
      dailySolved: Object.keys(store.daily).length,
      endlessSolved: store.endless.solvedCount,
    };
  }

  root.InkshiftStorage = {
    STORAGE_KEY,
    MASTER_MILESTONES,
    loadStore,
    saveStore,
    recordPuzzleCompletion,
    revalidateOpenStore,
    getOpenCollectionSummary,
    getChapterSummary,
    getOverallSummary,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.InkshiftStorage;
  }
})(typeof window !== 'undefined' ? window : globalThis);

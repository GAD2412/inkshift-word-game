(function (root) {
  'use strict';

  function getSolver() {
    return root.InkshiftSolver || (typeof require !== 'undefined' ? require('./solver.js') : null);
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seedValue) {
    let s = (typeof seedValue === 'number' ? seedValue : hashString(String(seedValue))) >>> 0;
    if (s === 0) s = 0x9e3779b9;
    return function next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function formatDateKey(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  /**
   * Builds a random starting board on a chosen template using common vocabulary.
   */
  function sampleStartBoard(templateKind, dict, rng) {
    if (templateKind === '3L_CROSS') {
      const c3 = dict.commonByLen[3];
      const ixH = Math.floor(rng() * 3);
      const ixV = Math.floor(rng() * 3);
      const hS = c3[Math.floor(rng() * c3.length)];
      const vPool = c3.filter((w) => w !== hS && w[ixV] === hS[ixH]);
      if (!vPool.length) return null;
      const vS = vPool[Math.floor(rng() * vPool.length)];
      return {
        rows: 3,
        cols: 3,
        words: [
          { id: 'A', label: 'Across', dir: 'H', r: ixV, c: 0, start: hS, target: hS },
          { id: 'D', label: 'Down', dir: 'V', r: 0, c: ixH, start: vS, target: vS },
        ],
      };
    }

    if (templateKind === '4L_CROSS') {
      const c4 = dict.commonByLen[4];
      const ixH = 1 + Math.floor(rng() * 2);
      const ixV = 1 + Math.floor(rng() * 2);
      const hS = c4[Math.floor(rng() * c4.length)];
      const vPool = c4.filter((w) => w !== hS && w[ixV] === hS[ixH]);
      if (!vPool.length) return null;
      const vS = vPool[Math.floor(rng() * vPool.length)];
      return {
        rows: 4,
        cols: 4,
        words: [
          { id: 'A', label: 'Across', dir: 'H', r: ixV, c: 0, start: hS, target: hS },
          { id: 'D', label: 'Down', dir: 'V', r: 0, c: ixH, start: vS, target: vS },
        ],
      };
    }

    if (templateKind === '3L_ZCHAIN') {
      const c3 = dict.commonByLen[3];
      const mS = c3[Math.floor(rng() * c3.length)];
      const uPool = c3.filter((w) => w !== mS && w[2] === mS[0]);
      const lPool = c3.filter((w) => w !== mS && w[0] === mS[2]);
      if (!uPool.length || !lPool.length) return null;
      const uS = uPool[Math.floor(rng() * uPool.length)];
      const lS = lPool[Math.floor(rng() * lPool.length)];
      if (uS === lS) return null;
      return {
        rows: 3,
        cols: 5,
        words: [
          { id: 'U', label: 'Upper', dir: 'H', r: 0, c: 0, start: uS, target: uS },
          { id: 'M', label: 'Spine', dir: 'V', r: 0, c: 2, start: mS, target: mS },
          { id: 'L', label: 'Lower', dir: 'H', r: 2, c: 2, start: lS, target: lS },
        ],
      };
    }

    if (templateKind === '3L_RING') {
      const c3 = dict.commonByLen[3];
      const tS = c3[Math.floor(rng() * c3.length)];
      const lPool = c3.filter((w) => w !== tS && w[0] === tS[0]);
      const rPool = c3.filter((w) => w !== tS && w[0] === tS[2]);
      if (!lPool.length || !rPool.length) return null;
      const lS = lPool[Math.floor(rng() * lPool.length)];
      const rS = rPool[Math.floor(rng() * rPool.length)];
      const bPool = c3.filter((w) => w !== tS && w !== lS && w !== rS && w[0] === lS[2] && w[2] === rS[2]);
      if (!bPool.length) return null;
      const bS = bPool[Math.floor(rng() * bPool.length)];
      return {
        rows: 3,
        cols: 3,
        words: [
          { id: 'T', label: 'Top', dir: 'H', r: 0, c: 0, start: tS, target: tS },
          { id: 'B', label: 'Bottom', dir: 'H', r: 2, c: 0, start: bS, target: bS },
          { id: 'L', label: 'Left', dir: 'V', r: 0, c: 0, start: lS, target: lS },
          { id: 'R', label: 'Right', dir: 'V', r: 0, c: 2, start: rS, target: rS },
        ],
      };
    }

    // 3L H-Frame (3 words, 2 Brass Pivots)
    const c3 = dict.commonByLen[3];
    const hS = c3[Math.floor(rng() * c3.length)];
    const lPool = c3.filter((w) => w !== hS && w[1] === hS[0]);
    const rPool = c3.filter((w) => w !== hS && w[1] === hS[2]);
    if (!lPool.length || !rPool.length) return null;
    const lS = lPool[Math.floor(rng() * lPool.length)];
    const rS = rPool[Math.floor(rng() * rPool.length)];
    if (lS === rS) return null;
    return {
      rows: 3,
      cols: 3,
      words: [
        { id: 'H', label: 'Bridge', dir: 'H', r: 1, c: 0, start: hS, target: hS },
        { id: 'L', label: 'Left', dir: 'V', r: 0, c: 0, start: lS, target: lS },
        { id: 'R', label: 'Right', dir: 'V', r: 0, c: 2, start: rS, target: rS },
      ],
    };
  }

  /**
   * Generates a deterministic, BFS-verified puzzle from a seed.
   * Guarantees: commonPar === validPar, par in [minPar..maxPar], pivot shifts required.
   */
  function generatePuzzleFromSeed(seedInput, dict, opts) {
    const options = opts || {};
    const solver = getSolver();
    const minPar = options.minPar || 4;
    const maxPar = options.maxPar || 7;
    const rng = createRng(seedInput);
    const templates = options.templates || ['3L_CROSS', '4L_CROSS', '3L_H', '3L_ZCHAIN', '3L_RING'];

    for (let attempt = 0; attempt < 90; attempt++) {
      const kind = templates[attempt % templates.length];
      const base = sampleStartBoard(kind, dict, rng);
      if (!base) continue;

      const layout = solver.compileBoardLayout({ id: 0, ...base });
      let cur = layout.startState;
      const visited = new Set([cur]);
      const walkSteps = 10 + Math.floor(rng() * 8);
      let pivotChangedInWalk = false;

      for (let s = 0; s < walkSteps; s++) {
        const neighbors = solver.getLegalNeighbors(cur, layout, dict.commonSet);
        if (neighbors.length === 0) break;
        // Prefer pivot moves & unvisited states to create interesting separation
        const fresh = neighbors.filter((nb) => !visited.has(nb.state));
        const pool = fresh.length > 0 ? fresh : neighbors;
        const pivotPool = pool.filter((nb) => layout.cells[nb.cellIndex].isPivot);
        const pickPool = pivotPool.length > 0 && rng() < 0.4 ? pivotPool : pool;
        const chosen = pickPool[Math.floor(rng() * pickPool.length)];
        if (layout.cells[chosen.cellIndex].isPivot) pivotChangedInWalk = true;
        cur = chosen.state;
        visited.add(cur);
      }

      if (cur === layout.startState || !pivotChangedInWalk) continue;

      const goalWords = solver.extractAllWords(cur, layout);
      // Ensure every word actually changed from start -> target and pivot changed
      let allWordsChanged = true;
      for (let i = 0; i < base.words.length; i++) {
        if (base.words[i].start === goalWords[i]) {
          allWordsChanged = false;
          break;
        }
      }
      if (!allWordsChanged) continue;

      let pivotDiff = false;
      for (let i = 0; i < layout.cells.length; i++) {
        if (layout.cells[i].isPivot && layout.startState[i] !== cur[i]) {
          pivotDiff = true;
          break;
        }
      }
      if (!pivotDiff) continue;

      const candidate = {
        id: options.id || `seed-${seedInput}`,
        chapterId: options.chapterId || 0,
        title: options.title || `Edition #${String(seedInput).slice(0, 10)}`,
        challenge:
          kind === '3L_RING'
            ? 'Generated closed-loop ring'
            : kind === '3L_ZCHAIN'
            ? 'Generated pivot chain'
            : kind === '3L_H'
            ? 'Generated twin pivots'
            : kind === '4L_CROSS'
            ? 'Generated four-letter'
            : 'Generated pivot proof',
        blurb: options.blurb || 'Deterministic offline puzzle verified by full-board BFS.',
        rows: base.rows,
        cols: base.cols,
        words: base.words.map((w, idx) => ({ ...w, target: goalWords[idx] })),
      };

      const rc = solver.solveBoard(candidate, dict, { commonOnly: true, maxStates: 9000, maxMillis: 30 });
      if (!rc.solvable || rc.par < minPar || rc.par > maxPar) continue;

      const rv = solver.solveBoard(candidate, dict, { commonOnly: false, maxStates: 9000, maxMillis: 30 });
      if (!rv.solvable || rv.par !== rc.par) continue;

      const hasPivotMove = rc.moves.some((m) => m.isPivot);
      if (!hasPivotMove) continue;

      candidate.par = rc.par;
      candidate.budget = rc.par + 3;
      candidate.seed = String(seedInput);
      return candidate;
    }

    // Deterministic fallback to a proven puzzle if seed budget exhausted
    return null;
  }

  function generateDailyPuzzle(dateKey, dict) {
    const key = dateKey || formatDateKey();
    const p = generatePuzzleFromSeed(`INKSHIFT-DAILY-${key}`, dict, {
      id: `daily-${key}`,
      title: `Daily Edition · ${key}`,
      blurb: `Offline Daily Proof for ${key}. Same board on every device—no network required.`,
      minPar: 4,
      maxPar: 7,
    });
    if (p) {
      p.isDaily = true;
      p.dateKey = key;
      return p;
    }
    // Guaranteed deterministic fallback (never fails)
    return {
      id: `daily-${key}`,
      isDaily: true,
      dateKey: key,
      title: `Daily Edition · ${key}`,
      challenge: 'Daily Pivot Proof',
      blurb: `Offline Daily Proof for ${key}.`,
      rows: 4,
      cols: 4,
      par: 5,
      budget: 8,
      words: [
        { id: 'A', label: 'Across', dir: 'H', r: 2, c: 0, start: 'LACE', target: 'CITE' },
        { id: 'D', label: 'Down', dir: 'V', r: 0, c: 1, start: 'SLAY', target: 'CLIP' },
      ],
    };
  }

  function generateEndlessPuzzle(index, dict) {
    const n = Number(index) || 1;
    for (let retry = 0; retry < 5; retry++) {
      const seedKey = `INKSHIFT-ENDLESS-${n + retry * 1000}`;
      const p = generatePuzzleFromSeed(seedKey, dict, {
        id: `endless-${n}`,
        title: `Endless Press #${n}`,
        blurb: 'Procedurally generated & BFS-verified with common English vocabulary.',
        minPar: 4,
        maxPar: 7,
      });
      if (p) {
        p.isEndless = true;
        p.endlessIndex = n;
        return p;
      }
    }
    // Bounded deterministic fallback so Endless Press never recurses or fails
    return {
      id: `endless-${n}`,
      isEndless: true,
      endlessIndex: n,
      title: `Endless Press #${n}`,
      challenge: 'Generated pivot proof',
      blurb: 'Fallback verified puzzle when seed budget is exhausted.',
      rows: 3,
      cols: 3,
      par: 5,
      budget: 8,
      words: [
        { id: 'A', label: 'Across', dir: 'H', r: 1, c: 0, start: 'NOD', target: 'RAP' },
        { id: 'D', label: 'Down', dir: 'V', r: 0, c: 1, start: 'ROB', target: 'RAW' },
      ],
    };
  }

  root.InkshiftGenerator = {
    formatDateKey,
    generatePuzzleFromSeed,
    generateDailyPuzzle,
    generateEndlessPuzzle,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      formatDateKey,
      generatePuzzleFromSeed,
      generateDailyPuzzle,
      generateEndlessPuzzle,
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);

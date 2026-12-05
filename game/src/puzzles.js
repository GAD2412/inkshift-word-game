(function (root) {
  'use strict';

  const PROTOTYPE_PUZZLES = [
    {
      id: 1,
      chapter: 'Prototype',
      title: 'First Proof',
      challenge: 'Shared-letter transformation',
      blurb: 'Stage both words first, then flip the shared Brass Pivot to transform them together.',
      rows: 3,
      cols: 3,
      par: 3,
      budget: 5,
      words: [
        { id: 'A', label: 'Across', dir: 'H', r: 1, c: 0, start: 'CAT', target: 'HIT' },
        { id: 'D', label: 'Down', dir: 'V', r: 0, c: 1, start: 'MAP', target: 'MIX' },
      ],
    },
    {
      id: 2,
      chapter: 'Prototype',
      title: 'Dual Staging',
      challenge: 'Preparation before changing a pivot',
      blurb: 'The Brass Pivot is locked until both intersecting words are prepared along separate branches.',
      rows: 3,
      cols: 3,
      par: 5,
      budget: 7,
      words: [
        { id: 'A', label: 'Across', dir: 'H', r: 1, c: 0, start: 'NOD', target: 'RAP' },
        { id: 'D', label: 'Down', dir: 'V', r: 0, c: 1, start: 'ROB', target: 'RAW' },
      ],
    },
    {
      id: 3,
      chapter: 'Prototype',
      title: 'Four-Letter Lock',
      challenge: 'Four-letter constraints',
      blurb: 'Longer words narrow the bridge options. Build matching consonants around the vowel pivot.',
      rows: 4,
      cols: 4,
      par: 5,
      budget: 8,
      words: [
        { id: 'A', label: 'Across', dir: 'H', r: 2, c: 0, start: 'LACE', target: 'CITE' },
        { id: 'D', label: 'Down', dir: 'V', r: 0, c: 1, start: 'SLAY', target: 'CLIP' },
      ],
    },
    {
      id: 4,
      chapter: 'Prototype',
      title: 'The Detour',
      challenge: 'A necessary detour',
      blurb: 'Some letters already match the target—but you must break them temporarily to cross the bridge.',
      rows: 4,
      cols: 4,
      par: 7,
      budget: 10,
      words: [
        { id: 'A', label: 'Across', dir: 'H', r: 1, c: 0, start: 'WARY', target: 'FURY' },
        { id: 'D', label: 'Down', dir: 'V', r: 0, c: 1, start: 'HAUL', target: 'MULL' },
      ],
    },
    {
      id: 5,
      chapter: 'Prototype',
      title: 'Twin Pivots',
      challenge: 'Multiple dependent pivots',
      blurb: 'Two Brass Pivots link three words. Shift one pivot to unlock staging for the next.',
      rows: 3,
      cols: 3,
      par: 7,
      budget: 10,
      words: [
        { id: 'H', label: 'Bridge', dir: 'H', r: 1, c: 0, start: 'LIT', target: 'RAN' },
        { id: 'L', label: 'Left', dir: 'V', r: 0, c: 0, start: 'ALE', target: 'ART' },
        { id: 'R', label: 'Right', dir: 'V', r: 0, c: 2, start: 'ATE', target: 'AND' },
      ],
    },
  ];

  root.InkshiftPuzzles = { PROTOTYPE_PUZZLES };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PROTOTYPE_PUZZLES };
  }
})(typeof window !== 'undefined' ? window : globalThis);

(function (root) {
  'use strict';

  function getSolver() {
    return root.InkshiftSolver || (typeof require !== 'undefined' ? require('./solver.js') : null);
  }

  const CATEGORIES = {
    ANIMAL: {
      name: 'Animal',
      desc: 'Living creatures (birds, mammals, fish, insects)',
      words: [
        'ANT','APE','BAT','BEE','BUG','CAT','COW','CUB','DOE','DOG','EEL','ELK','EWE','FLY','FOX','HEN','HOG','KID','OWL','PIG','RAM','RAT','SOW','YAK',
        'BEAR','BIRD','BOAR','BULL','CALF','COLT','CRAB','CROW','DEER','DOVE','DUCK','FAWN','FISH','FOAL','FROG','GOAT','GULL','HARE','HAWK','LAMB','LARK','LION','MOLE','MOTH','MULE','NEWT','SEAL','SWAN','TOAD','WASP','WOLF','WORM','WREN',
      ],
    },
    OBJECT: {
      name: 'Object',
      desc: 'Everyday physical tools, vessels, gear, or furniture',
      words: [
        'BAG','BED','BIN','BOW','BOX','CAN','CAP','CAR','COG','COT','CUP','FAN','HAT','JAR','JUG','KEY','LID','MAP','MAT','MOP','MUG','NET','PAN','PEN','PIN','POT','RUG','SAW','TOY','TUB','URN','VAN','WIG',
        'BELL','BELT','BOAT','BOOK','BOOT','BOWL','CAGE','CART','COAT','COMB','CORD','DESK','DOOR','DRUM','FORK','GATE','GOWN','HELM','HOOK','HORN','LAMP','LOCK','LOOM','MASK','NAIL','OVEN','PAIL','PIPE','RING','ROPE','SACK','SHOE','SLED','SOFA','SUIT','TENT','TRAY','VASE','VEST','WALL','WHIP',
      ],
    },
    NATURE: {
      name: 'Nature',
      desc: 'Natural elements, landforms, weather, or plants',
      words: [
        'AIR','BAY','BOG','DEW','FOG','ICE','MUD','OAK','ORE','SEA','SKY','SUN','WEB',
        'BARK','CAVE','CLAY','COAL','DAWN','DUNE','DUST','FERN','FIRE','FOAM','GALE','GOLD','HAIL','HILL','LAKE','LAVA','LEAF','MIST','MOON','MOSS','PEAK','PINE','POND','RAIN','REEF','ROCK','ROOT','SAND','SEED','SNOW','SOIL','STAR','STEM','TIDE','TREE','WAVE','WEED','WIND','WOOD',
      ],
    },
    ACTION: {
      name: 'Action',
      desc: 'Direct action verbs',
      words: [
        'ACT','ADD','AIM','ASK','BEG','BID','BOW','BUY','CUT','DIG','DIP','DRY','EAT','FLY','FRY','HIT','HOP','HUG','JOG','MIX','NOD','PAY','RUN','SAY','SEE','SET','SEW','SIT','SKI','TRY','WIN',
        'BAKE','BARK','BEAT','BEND','BITE','BLOW','BURN','CALL','CAST','CHOP','CLAP','COOK','CURE','DARE','DIVE','DRAW','DROP','FALL','FEED','FEEL','FIND','FOLD','GIVE','GLOW','GROW','HANG','HEAR','HELP','HIDE','HOLD','HUNT','JUMP','KEEP','KICK','KISS','KNIT','LEAD','LEAN','LEAP','LEND','LIFT','LOCK','LOOK','MAKE','MELT','MEND','MOVE','PACK','PASS','PEEK','PICK','PLAY','POUR','PULL','PUSH','READ','RIDE','RING','ROLL','ROAM','SAIL','SAVE','SEEK','SEND','SING','SINK','SLIP','SNAP','SOAR','SPIN','STAY','STEP','STOP','SWIM','TAKE','TALK','TEAR','TELL','TOSS','TURN','WAIT','WAKE','WALK','WASH','WEAR','WEEP','WISH','WORK','WRAP',
      ],
    },
    FOOD: {
      name: 'Food',
      desc: 'Foods, grains, drinks, or ingredients',
      words: [
        'ALE','BUN','COB','COD','EGG','FIG','HAM','JAM','NUT','OAT','PEA','PIE','RYE','SOY','TEA','YAM',
        'BEAN','BEEF','BEER','BEET','CAKE','CORN','CRAB','DUCK','FISH','FLAN','FOOD','HERB','KALE','LAMB','LEEK','LIME','MEAL','MEAT','MILK','MINT','OATS','PEAR','PEAS','PLUM','PORK','RICE','ROLL','SALT','SOUP','STEW','TART','VEAL','WINE',
      ],
    },
  };

  const CATEGORY_SETS = {};
  for (const [k, v] of Object.entries(CATEGORIES)) {
    CATEGORY_SETS[k] = new Set(v.words);
  }

  const WORD_NOTES = {
    BOG: 'Wet spongy marshland',
    COG: 'Toothed wheel in a gear mechanism',
    COT: 'Light portable bed frame',
    DOE: 'Female deer',
    ELK: 'Large antlered deer',
    EWE: 'Female sheep',
    FIG: 'Sweet tear-shaped fruit',
    HELM: 'Steering wheel or tiller of a ship',
    LOOM: 'Frame for weaving thread into cloth',
    MOLE: 'Small burrowing mammal',
    NEWT: 'Small semi-aquatic salamander',
    ORE: 'Natural rock bearing metal',
    PAIL: 'Bucket with a carrying handle',
    RYE: 'Cereal grain used for bread and malt',
    SOW: 'Adult female pig (or plant seeds)',
    TART: 'Small open pastry with fruit filling',
    URN: 'Tall rounded vase or vessel',
    WREN: 'Small active songbird',
    YAK: 'Long-haired mountain ox',
    YAM: 'Sweet starchy tuber',
  };

  const OPEN_COMMISSIONS = [
    {
      id: 'OP-1',
      mode: 'open',
      variation: 'Category',
      title: 'Menagerie & Tools',
      challenge: 'Multi-goal discovery',
      blurb: 'Turn CAT into another Animal and MAP into an Object using at least 1 Brass Pivot shift.',
      rows: 3,
      cols: 3,
      minPivots: 1,
      par: 2,
      budget: 5,
      words: [
        { id: 'A', label: 'Across', dir: 'H', r: 1, c: 0, start: 'CAT', category: 'ANIMAL' },
        { id: 'D', label: 'Down', dir: 'V', r: 0, c: 1, start: 'MAP', category: 'OBJECT' },
      ],
    },
    {
      id: 'OP-2',
      mode: 'open',
      variation: 'Category',
      title: 'Kitchen & Motion',
      challenge: 'Open action-to-food',
      blurb: 'Print a different Action (Across) and a Food (Down) with at least 1 Brass Pivot shift.',
      rows: 3,
      cols: 3,
      minPivots: 1,
      par: 5,
      budget: 8,
      words: [
        { id: 'A', label: 'Across', dir: 'H', r: 1, c: 0, start: 'RUN', category: 'ACTION' },
        { id: 'D', label: 'Down', dir: 'V', r: 0, c: 1, start: 'BUN', category: 'FOOD' },
      ],
    },
    {
      id: 'OP-3',
      mode: 'open',
      variation: 'Structural',
      title: 'Clean Slate Press',
      challenge: 'Zero-overlap constraint',
      blurb: 'Print an Animal (Across) and Object (Down) with zero starting letters kept on any tile.',
      rows: 3,
      cols: 3,
      minPivots: 1,
      noStartLetters: true,
      par: 5,
      budget: 8,
      words: [
        { id: 'A', label: 'Across', dir: 'H', r: 1, c: 0, start: 'CAT', category: 'ANIMAL' },
        { id: 'D', label: 'Down', dir: 'V', r: 0, c: 1, start: 'MAP', category: 'OBJECT' },
      ],
    },
    {
      id: 'OP-4',
      mode: 'open',
      variation: 'Category',
      title: 'Workshop & Action',
      challenge: 'Four-letter commission',
      blurb: 'Transform COAT into a different 4-letter Object and STOP into a different 4-letter Action.',
      rows: 4,
      cols: 4,
      minPivots: 1,
      par: 3,
      budget: 6,
      words: [
        { id: 'A', label: 'Across', dir: 'H', r: 2, c: 0, start: 'COAT', category: 'OBJECT' },
        { id: 'D', label: 'Down', dir: 'V', r: 0, c: 1, start: 'STOP', category: 'ACTION' },
      ],
    },
    {
      id: 'OP-5',
      mode: 'open',
      variation: 'Hybrid',
      title: 'Cascade Commission',
      challenge: 'Two-pivot chain',
      blurb: 'Turn Upper into an Animal, Lower into an Object, and keep all 3 words distinct (>= 2 pivots).',
      rows: 3,
      cols: 5,
      minPivots: 2,
      distinctWords: true,
      par: 4,
      budget: 7,
      words: [
        { id: 'U', label: 'Upper', dir: 'H', r: 0, c: 0, start: 'WIT', category: 'ANIMAL' },
        { id: 'M', label: 'Spine', dir: 'V', r: 0, c: 2, start: 'TOP', category: null },
        { id: 'L', label: 'Lower', dir: 'H', r: 2, c: 2, start: 'PRY', category: 'OBJECT' },
      ],
    },
    {
      id: 'OP-6',
      mode: 'open',
      variation: 'Structural',
      title: 'Thematic Ring',
      challenge: '3-pivot closed loop',
      blurb: 'Change all 4 ring words into distinct words, include at least 3 Animal/Object/Nature words, and change 3 distinct Brass Pivots.',
      rows: 3,
      cols: 3,
      minPivots: 3,
      distinctWords: true,
      minThemedWords: 3,
      par: 4,
      budget: 7,
      words: [
        { id: 'T', label: 'Top', dir: 'H', r: 0, c: 0, start: 'BED', category: null },
        { id: 'B', label: 'Bottom', dir: 'H', r: 2, c: 0, start: 'RUN', category: null },
        { id: 'L', label: 'Left', dir: 'V', r: 0, c: 0, start: 'BAR', category: null },
        { id: 'R', label: 'Right', dir: 'V', r: 0, c: 2, start: 'DEN', category: null },
      ],
    },
  ];

  function isInCategory(word, categoryKey) {
    if (!categoryKey) return true;
    const set = CATEGORY_SETS[categoryKey];
    return set ? set.has(word) : false;
  }

  function isAnyThemed(word) {
    return (
      CATEGORY_SETS.ANIMAL.has(word) ||
      CATEGORY_SETS.OBJECT.has(word) ||
      CATEGORY_SETS.NATURE.has(word)
    );
  }

  function countChangedPivots(state, layout) {
    let changed = 0;
    let total = 0;
    for (let i = 0; i < layout.cells.length; i++) {
      if (!layout.cells[i].isPivot) continue;
      total += 1;
      if (state[i] !== layout.cells[i].start) changed += 1;
    }
    return { changed, total };
  }

  function evaluateOpenBoard(commission, state, layout) {
    const solver = getSolver();
    const words = solver.extractAllWords(state, layout);
    const wordChecks = [];
    let allWordsOk = true;

    for (let i = 0; i < layout.words.length; i++) {
      const spec = commission.words[i];
      const w = words[i];
      const changed = w !== spec.start;
      const catOk = isInCategory(w, spec.category);
      const ok = changed && catOk;
      if (!ok) allWordsOk = false;
      wordChecks.push({
        id: spec.id,
        label: spec.label,
        word: w,
        start: spec.start,
        category: spec.category,
        changed,
        catOk,
        ok,
      });
    }

    const minPivots = commission.minPivots || 1;
    const pivotInfo = countChangedPivots(state, layout);
    const changedPivots = pivotInfo.changed;
    const pivotsOk = changedPivots >= minPivots;

    let changedCells = 0;
    for (let i = 0; i < layout.cells.length; i++) {
      if (state[i] !== layout.cells[i].start) changedCells += 1;
    }
    const noStartOk = !commission.noStartLetters || changedCells === layout.cells.length;

    const distinctOk = !commission.distinctWords || new Set(words).size === words.length;
    const themedCount = words.filter(isAnyThemed).length;
    const themedOk = !commission.minThemedWords || themedCount >= commission.minThemedWords;

    const objectives = [];
    for (const wc of wordChecks) {
      if (wc.category) {
        const catName = CATEGORIES[wc.category] ? CATEGORIES[wc.category].name : wc.category;
        objectives.push({
          id: `word-${wc.id}`,
          text: `${wc.label}: turn ${wc.start} into a different ${catName}`,
          statusText: wc.ok ? `${wc.word} ✓` : wc.word,
          done: wc.ok,
          categoryKey: wc.category,
        });
      }
    }

    if (wordChecks.every((wc) => !wc.category)) {
      const changedCount = wordChecks.filter((wc) => wc.changed).length;
      objectives.push({
        id: 'all-changed',
        text: `Change all ${wordChecks.length} ring words from their starts`,
        statusText: `${changedCount}/${wordChecks.length}`,
        done: allWordsOk,
        categoryKey: null,
      });
    }

    objectives.push({
      id: 'pivots',
      text:
        minPivots === 1
          ? 'End with 1 Brass Pivot changed from its starting letter'
          : `End with ${minPivots} distinct Brass Pivots changed from start`,
      statusText: `${changedPivots}/${minPivots}`,
      done: pivotsOk,
      categoryKey: null,
    });

    if (commission.noStartLetters) {
      objectives.push({
        id: 'clean-slate',
        text: 'Change every tile on the board from its start letter',
        statusText: `${changedCells}/${layout.cells.length}`,
        done: noStartOk,
        categoryKey: null,
      });
    }

    if (commission.minThemedWords) {
      objectives.push({
        id: 'themed',
        text: `Include at least ${commission.minThemedWords} Animal, Object, or Nature words`,
        statusText: `${themedCount}/${commission.minThemedWords}`,
        done: themedOk,
        categoryKey: 'THEMED',
      });
    }

    if (commission.distinctWords) {
      objectives.push({
        id: 'distinct',
        text: `Keep all ${words.length} words distinct`,
        statusText: distinctOk ? 'Distinct ✓' : 'Duplicate',
        done: distinctOk,
        categoryKey: null,
      });
    }

    const solved = allWordsOk && pivotsOk && noStartOk && distinctOk && themedOk;
    return {
      solved,
      words,
      wordChecks,
      changedPivots,
      totalPivots: pivotInfo.total,
      pivotsOk,
      changedCells,
      totalCells: layout.cells.length,
      noStartOk,
      distinctOk,
      themedCount,
      themedOk,
      objectives,
    };
  }

  function solveOpenCommission(commission, dict, opts) {
    const solver = getSolver();
    const options = opts || {};
    const wordSet = options.commonOnly === false ? dict.validSet : dict.commonSet;
    const maxStates = options.maxStates || 180000;
    const maxDist = options.maxDist !== undefined ? options.maxDist : commission.budget;
    const layout = solver.compileBoardLayout({
      id: commission.id,
      rows: commission.rows,
      cols: commission.cols,
      words: commission.words.map((w) => ({ ...w, target: w.start })),
    });
    const visited = new Set([layout.startState]);
    const queue = [{ state: layout.startState, dist: 0, firstMove: null }];
    let head = 0;
    let minPar = null;
    const destinations = new Map();

    while (head < queue.length && visited.size < maxStates) {
      const cur = queue[head++];
      if (cur.dist > maxDist) break;

      const ev = evaluateOpenBoard(commission, cur.state, layout);
      if (ev.solved) {
        if (minPar === null) minPar = cur.dist;
        if (!destinations.has(cur.state)) {
          destinations.set(cur.state, {
            state: cur.state,
            dist: cur.dist,
            words: ev.words,
            firstMove: cur.firstMove,
          });
        }
        // Gameplay auto-completes on win, so solved states are terminal.
        continue;
      }

      if (cur.dist === maxDist) continue;
      const nbs = solver.getLegalNeighbors(cur.state, layout, wordSet);
      for (let i = 0; i < nbs.length; i++) {
        const nb = nbs[i];
        if (visited.has(nb.state)) continue;
        visited.add(nb.state);
        queue.push({
          state: nb.state,
          dist: cur.dist + 1,
          firstMove: cur.firstMove || nb,
        });
      }
    }

    const list = [...destinations.values()];
    return {
      solvable: minPar !== null,
      par: minPar,
      distinctDestinations: list.length,
      samples: list.slice(0, 6),
      visitedStates: visited.size,
    };
  }

  root.InkshiftCommissions = {
    CATEGORIES,
    CATEGORY_SETS,
    WORD_NOTES,
    OPEN_COMMISSIONS,
    isInCategory,
    isAnyThemed,
    evaluateOpenBoard,
    solveOpenCommission,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.InkshiftCommissions;
  }
})(typeof window !== 'undefined' ? window : globalThis);

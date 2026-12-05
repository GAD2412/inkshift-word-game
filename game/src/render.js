(function (root) {
  'use strict';

  const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  const SHORT_CHAPTER_NAMES = {
    1: 'Apprentice',
    2: 'Long-Form',
    3: 'Detour',
    4: 'Twin Pivots',
    5: 'Chains',
    6: 'Closed Loops',
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function renderChapterTabs(container, chapters, activeChapterId, mode, store, allPuzzles, onSelectChapter) {
    container.replaceChildren();
    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i];
      const summary = root.InkshiftStorage.getChapterSummary(store, ch.id, allPuzzles);
      const isActive = mode === 'chapters' && ch.id === activeChapterId;
      const btn = el('button', 'chapter-tab' + (isActive ? ' active' : ''));
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(isActive));
      btn.title = `${ch.name}: ${ch.subtitle}`;
      const label = SHORT_CHAPTER_NAMES[ch.id] || ch.name;
      btn.appendChild(el('span', null, `${ROMAN[i] || ch.id}. ${label}`));
      btn.appendChild(el('span', 'chapter-count', `${summary.solved}/${summary.total}`));
      btn.addEventListener('click', () => onSelectChapter(ch.id));
      container.appendChild(btn);
    }
  }

  const SHORT_OPEN_NAMES = {
    'OP-1': 'Menagerie',
    'OP-2': 'Bistro',
    'OP-3': 'Clean Slate',
    'OP-4': 'Workshop',
    'OP-5': 'Cascade',
    'OP-6': 'Ring',
  };

  function renderOpenCommissionTabs(container, commissions, currentId, store, onSelect) {
    container.replaceChildren();
    for (let i = 0; i < commissions.length; i++) {
      const c = commissions[i];
      const rec = store.open && store.open[c.id];
      const count = rec && Array.isArray(rec.discoveredStates) ? rec.discoveredStates.length : 0;
      const isActive = c.id === currentId;
      const btn = el('button', 'chapter-tab' + (isActive ? ' active' : ''));
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(isActive));
      btn.title = `${c.id}: ${c.title} (Par ${c.par})`;
      const shortName = SHORT_OPEN_NAMES[c.id] || c.title;
      btn.appendChild(el('span', null, `${i + 1}. ${shortName}`));
      btn.appendChild(el('span', 'chapter-count', count > 0 ? `${count} found` : c.variation));
      btn.addEventListener('click', () => onSelect(c.id));
      container.appendChild(btn);
    }
  }

  function renderPuzzleTabs(container, puzzles, currentId, store, mode, onSelectPuzzle) {
    container.replaceChildren();
    if (mode !== 'chapters') return;

    for (const p of puzzles) {
      const rec = store.puzzles[p.id];
      const btn = el('button', 'puzzle-pip' + (p.id === currentId ? ' active' : ''));
      btn.type = 'button';
      btn.dataset.puzzleId = String(p.id);
      btn.title = `${p.id}. ${p.title} (Par ${p.par})`;
      btn.appendChild(el('span', null, `#${p.id}`));
      if (rec && rec.medal) {
        const sym = rec.medal === 'gold' ? '★' : rec.medal === 'silver' ? '◆' : '✓';
        btn.appendChild(el('span', `pip-medal ${rec.medal}`, sym));
      }
      btn.addEventListener('click', () => onSelectPuzzle(p.id));
      container.appendChild(btn);
    }
  }

  function renderBoard(container, game, options, onSelectCell) {
    const { layout, state, selectedCell, lastHint, lastFeedback } = game;
    const maxDim = Math.max(layout.rows, layout.cols);
    const tileSize = maxDim >= 5 ? 72 : maxDim === 4 ? 82 : 96;
    const tileFont = maxDim >= 5 ? 30 : maxDim === 4 ? 36 : 44;

    container.style.gridTemplateColumns = `repeat(${layout.cols}, ${tileSize}px)`;
    container.style.setProperty('--tile-size', `${tileSize}px`);
    container.style.setProperty('--tile-font', `${tileFont}px`);
    container.replaceChildren();

    const wordStartLabels = new Map();
    for (const w of layout.words) {
      const key = `${w.r},${w.c}`;
      const existing = wordStartLabels.get(key) || [];
      existing.push(w.dir === 'H' ? '→' : '↓');
      wordStartLabels.set(key, existing);
    }

    const linkedSet = new Set(
      lastFeedback && lastFeedback.kind !== 'error' && Array.isArray(lastFeedback.affectedCellIndices)
        ? lastFeedback.affectedCellIndices
        : []
    );
    const blockedSet = new Set(
      lastFeedback && lastFeedback.kind === 'error' && Array.isArray(lastFeedback.affectedCellIndices)
        ? lastFeedback.affectedCellIndices
        : []
    );

    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        const cellIdx = layout.cellMap.get(`${r},${c}`);
        if (cellIdx === undefined) {
          const voidBox = el('div', 'board-void');
          voidBox.style.width = `${tileSize}px`;
          voidBox.style.height = `${tileSize}px`;
          container.appendChild(voidBox);
          continue;
        }

        const cell = layout.cells[cellIdx];
        const ch = state[cellIdx];
        const matched = !game.isOpen && ch === cell.target;
        const changed = ch !== cell.start;
        const classes = ['tile-btn'];
        if (cell.isPivot) classes.push('is-pivot');
        if (matched) classes.push('is-matched');
        else if (game.isOpen && changed) classes.push('is-open-changed');
        if (linkedSet.has(cellIdx)) classes.push('is-linked-word');
        if (blockedSet.has(cellIdx)) classes.push('is-blocked-word');
        if (lastFeedback && lastFeedback.isPivotShift && lastFeedback.changedCell === cellIdx) {
          classes.push('is-pivot-shifted');
        }
        if (cellIdx === selectedCell && !game.solved) classes.push('is-selected');
        if (options.onboardCell === cellIdx && !game.solved) classes.push('is-onboard-cue');
        if (lastFeedback && lastFeedback.kind === 'error' && lastFeedback.changedCell === cellIdx) {
          classes.push('is-blocked-cell');
        }
        if (lastHint && lastHint.cellIndex === cellIdx) classes.push('is-hinted');

        if (options.animCell === cellIdx && options.animClass) {
          classes.push(options.animClass);
        } else if (
          options.animWave &&
          linkedSet.has(cellIdx) &&
          options.animCell !== cellIdx
        ) {
          classes.push('anim-wave');
        }

        const btn = el('button', classes.join(' '));
        btn.type = 'button';
        btn.dataset.cellIndex = String(cellIdx);
        btn.setAttribute(
          'aria-label',
          game.isOpen
            ? `Row ${r + 1} Column ${c + 1}, letter ${ch}${cell.isPivot ? ', Brass Pivot shared tile' : ''}`
            : `Row ${r + 1} Column ${c + 1}, letter ${ch}, target ${cell.target}${cell.isPivot ? ', Brass Pivot shared tile' : ''}`
        );

        btn.appendChild(document.createTextNode(ch));

        if (cell.isPivot) {
          const badge = el('span', 'tile-pivot-badge', '❖');
          badge.title = 'Brass Pivot: shared by intersecting words';
          btn.appendChild(badge);
        }

        if (!game.isOpen && options.showGuides !== false) {
          if (matched) {
            btn.appendChild(el('span', 'tile-match-badge', '✓'));
          } else {
            btn.appendChild(el('span', 'tile-target-hint', `→${cell.target}`));
          }
        } else if (!game.isOpen && matched) {
          btn.appendChild(el('span', 'tile-match-badge', '✓'));
        }

        const tags = wordStartLabels.get(`${r},${c}`);
        if (tags) {
          btn.appendChild(el('span', 'tile-word-tags', tags.join('')));
        }

        btn.addEventListener('click', () => onSelectCell(cellIdx));
        container.appendChild(btn);
      }
    }
  }

  function renderTargetMiniGrid(container, game) {
    const { layout, state } = game;
    const cellPx = layout.cols >= 5 ? 19 : 22;
    container.style.gridTemplateColumns = `repeat(${layout.cols}, ${cellPx}px)`;
    container.replaceChildren();

    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        const cellIdx = layout.cellMap.get(`${r},${c}`);
        if (cellIdx === undefined) {
          const v = el('div', 'mini-void');
          v.style.width = `${cellPx}px`;
          v.style.height = `${cellPx}px`;
          container.appendChild(v);
          continue;
        }
        const cell = layout.cells[cellIdx];
        const classes = ['mini-cell'];
        if (cell.isPivot) classes.push('is-pivot');
        if (state[cellIdx] === cell.target) classes.push('is-matched');
        const box = el('div', classes.join(' '), cell.target);
        box.style.width = `${cellPx}px`;
        box.style.height = `${cellPx}px`;
        container.appendChild(box);
      }
    }
  }

  function renderBoardGoals(container, game, words, lastFeedback, onSelectWord, hoverPreview) {
    container.replaceChildren();
    if (hoverPreview && hoverPreview.length > 0) {
      for (const pw of hoverPreview) {
        const chip = el('div', 'goal-chip ' + (pw.valid ? 'is-preview-ok' : 'is-blocked'));
        chip.appendChild(el('span', 'goal-dir', `${pw.dir === 'H' ? '→' : '↓'} ${pw.label}`));
        chip.appendChild(el('span', 'goal-words', pw.valid ? `${pw.before} → ${pw.after}` : `✗ ${pw.after}`));
        container.appendChild(chip);
      }
      return;
    }

    const feedbackMap = new Map();
    if (lastFeedback && Array.isArray(lastFeedback.perWord)) {
      for (const fw of lastFeedback.perWord) {
        feedbackMap.set(fw.id, fw);
      }
    }

    const openChecks = game.isOpen && game.openEval ? game.openEval.wordChecks : null;

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const fb = feedbackMap.get(w.id);
      const oc = openChecks ? openChecks[i] : null;
      const isMatched = game.isOpen ? Boolean(oc && oc.ok) : w.matched;
      const classes = ['goal-chip'];
      if (isMatched) classes.push('is-matched');
      if (fb) classes.push(fb.valid ? 'is-shifted' : 'is-blocked');

      const btn = el('button', classes.join(' '));
      btn.type = 'button';
      const arrow = w.dir === 'H' ? '→' : '↓';
      btn.appendChild(el('span', 'goal-dir', `${arrow} ${w.label}`));
      if (game.isOpen) {
        const goalTag = oc && oc.category ? `[${oc.category}]` : '[NEW]';
        btn.title = `${w.label}: ${w.current} → ${goalTag}`;
        btn.appendChild(el('span', 'goal-words', `${w.current} → ${goalTag}`));
      } else {
        btn.title = `${w.label}: turn ${w.current} into ${w.target}`;
        btn.appendChild(el('span', 'goal-words', `${w.current} → ${w.target}`));
      }
      if (isMatched) {
        btn.appendChild(el('span', 'goal-check', '✓'));
      }
      btn.addEventListener('click', () => {
        if (onSelectWord) onSelectWord(w);
      });
      container.appendChild(btn);
    }

    if (game.isOpen && game.openEval) {
      const pChip = el('div', 'goal-chip ' + (game.openEval.pivotsOk ? 'is-matched' : ''));
      pChip.appendChild(el('span', 'goal-dir', '❖ PIVOT'));
      pChip.appendChild(el('span', 'goal-words', `${game.pivotShifts}/${game.puzzle.minPivots || 1}`));
      if (game.openEval.pivotsOk) pChip.appendChild(el('span', 'goal-check', '✓'));
      container.appendChild(pChip);
    }
  }

  function renderOpenSpecPanel(container, game, store, onOpenLexicon) {
    container.replaceChildren();
    if (!game.isOpen || !game.openEval) return;
    const ev = game.openEval;

    const list = el('div', 'open-spec-list');
    for (const wc of ev.wordChecks) {
      const row = el('div', 'open-spec-row' + (wc.ok ? ' is-ok' : ''));
      const left = el('div', 'open-spec-left');
      left.appendChild(el('span', 'word-status-label', wc.label));
      left.appendChild(el('strong', null, wc.word));
      row.appendChild(left);

      if (wc.category) {
        const catBtn = el('button', 'cat-link-btn', `${wc.category} ↗`);
        catBtn.type = 'button';
        catBtn.title = `View accepted ${wc.category} words`;
        catBtn.addEventListener('click', () => onOpenLexicon(wc.category));
        row.appendChild(catBtn);
      } else {
        row.appendChild(el('span', 'open-rule-tag', wc.changed ? 'NEW ✓' : 'CHANGE'));
      }
      list.appendChild(row);
    }
    container.appendChild(list);

    const constraints = el('div', 'open-constraints');
    const c1 = el('span', 'constraint-pill' + (ev.pivotsOk ? ' is-ok' : ''), `❖ Pivots: ${game.pivotShifts}/${game.puzzle.minPivots || 1}`);
    constraints.appendChild(c1);
    if (game.puzzle.noStartLetters) {
      constraints.appendChild(el('span', 'constraint-pill' + (ev.noStartOk ? ' is-ok' : ''), ev.noStartOk ? '0 Start Letters ✓' : 'Change All Tiles'));
    }
    if (game.puzzle.minThemedWords) {
      constraints.appendChild(el('span', 'constraint-pill' + (ev.themedOk ? ' is-ok' : ''), `Themed: ${ev.themedCount}/${game.puzzle.minThemedWords}`));
    }
    container.appendChild(constraints);

    const rec = store.open && store.open[game.puzzle.id];
    const foundWords = rec && Array.isArray(rec.discoveredWords) ? rec.discoveredWords : [];
    const disc = el('div', 'open-discovered');
    disc.textContent = foundWords.length > 0
      ? `Discovered (${foundWords.length}): ${foundWords.slice(-3).join(' · ')}`
      : 'Multiple valid solutions exist—discover your own route.';
    container.appendChild(disc);
  }

  function renderWordStatuses(container, words) {
    container.replaceChildren();
    for (const w of words) {
      const li = el('li', 'word-status-item' + (w.matched ? ' is-matched' : ''));
      const left = el('div');
      const dirBadge = w.dir === 'H' ? 'Across' : 'Down';
      const labelText = w.label.toLowerCase() === dirBadge.toLowerCase()
        ? `${w.dir === 'H' ? '→' : '↓'} ${dirBadge}`
        : `${w.dir === 'H' ? '→' : '↓'} ${w.label}`;
      left.appendChild(el('span', 'word-status-label', labelText));
      left.appendChild(el('strong', null, `${w.current} → ${w.target}`));
      li.appendChild(left);
      li.appendChild(el('span', null, w.matched ? '✓' : '·'));
      container.appendChild(li);
    }
  }

  function renderFeedback(barEl, badgeEl, metaEl, titleEl, detailEl, wordsEl, noteEl, feedback) {
    barEl.dataset.kind = feedback.kind || 'info';
    const labels = {
      info: 'CHALLENGE',
      valid: 'STEP',
      pivot: 'PIVOT SHIFT',
      win: 'SOLVED',
      error: 'BLOCKED',
      hint: 'HINT',
    };
    badgeEl.textContent = labels[feedback.kind] || 'INFO';

    if (feedback.isPivotShift && feedback.changedFrom && feedback.changedTo) {
      metaEl.textContent = `${feedback.wordCount} WORDS · 1 MOVE`;
      titleEl.textContent = `❖ ${feedback.changedFrom} → ${feedback.changedTo}`;
      detailEl.textContent = 'Shared Brass Pivot transformed intersecting words simultaneously.';
    } else if (feedback.kind === 'error') {
      metaEl.textContent = 'FREE TRY';
      titleEl.textContent = feedback.title;
      detailEl.textContent = feedback.detail;
    } else if (feedback.kind === 'info' && (!feedback.perWord || feedback.perWord.length === 0)) {
      metaEl.textContent = 'VALID WORDS ONLY';
      titleEl.textContent = feedback.title;
      detailEl.textContent = `${feedback.detail} Change 1 tile; ❖ shared pivots shift intersecting words simultaneously.`;
    } else {
      metaEl.textContent = '';
      titleEl.textContent = feedback.title;
      detailEl.textContent = feedback.detail;
    }

    wordsEl.replaceChildren();
    if (feedback.perWord && feedback.perWord.length > 0) {
      for (const w of feedback.perWord) {
        const line = el('div', 'transform-line ' + (w.valid ? 'ok' : 'bad'));
        const text = w.valid ? `${w.before} → ${w.after}` : `✗ ${w.after} (invalid)`;
        line.appendChild(el('span', null, text));
        line.appendChild(el('span', 'transform-dir', w.label));
        wordsEl.appendChild(line);
      }
    }

    if (noteEl) {
      if (feedback.wordNote) {
        noteEl.hidden = false;
        noteEl.textContent = `Lexicon: ${feedback.wordNote}`;
      } else {
        noteEl.hidden = true;
        noteEl.textContent = '';
      }
    }
  }

  function renderLetterTray(container, game, onTypeLetter, onHoverLetter) {
    container.replaceChildren();
    const curLetter = game.state[game.selectedCell] || '';
    const hintLetter = game.lastHint && game.lastHint.exact ? game.lastHint.letter : null;

    for (const row of KEY_ROWS) {
      const rowEl = el('div', 'tray-row');
      for (const ch of row) {
        const classes = ['key-btn'];
        if (ch === curLetter) classes.push('is-current');
        if (ch === hintLetter) classes.push('is-hint-key');
        const btn = el('button', classes.join(' '), ch);
        btn.type = 'button';
        btn.addEventListener('click', () => onTypeLetter(ch));
        if (onHoverLetter) {
          btn.addEventListener('mouseenter', () => onHoverLetter(ch));
          btn.addEventListener('mouseleave', () => onHoverLetter(null));
        }
        rowEl.appendChild(btn);
      }
      container.appendChild(rowEl);
    }
  }

  function renderProofTrail(listEl, countEl, game) {
    const n = game.history.length;
    countEl.textContent = n === 1 ? '1 move' : `${n} moves`;
    listEl.replaceChildren();
    if (n === 0) {
      listEl.appendChild(el('li', 'trail-empty', 'Your committed transformations appear here.'));
      return;
    }
    game.history.forEach((step, idx) => {
      const li = el('li', step.isPivot ? 'trail-pivot' : '');
      const wordsTxt = step.perWord.map((w) => w.after).join(' / ');
      const prefix = step.isPivot ? '❖ ' : '';
      li.textContent = `${idx + 1}. ${prefix}${step.from} → ${step.to} (${wordsTxt})`;
      listEl.appendChild(li);
    });
    listEl.scrollTop = listEl.scrollHeight;
  }

  function renderCompletionStats(container, game, formatDuration) {
    container.replaceChildren();
    const items = [
      ['Moves / Par', `${game.movesUsed} / ${game.puzzle.par}`],
      ['Time', formatDuration(game.elapsedMs)],
      ['Pivot Shifts', `❖ ${game.pivotShifts}`],
      ['Invalid Tries', String(game.invalidAttempts)],
      ['Hints Used', String(game.hintsUsed)],
    ];
    for (const [k, v] of items) {
      const box = el('div', 'stat-box');
      box.appendChild(el('span', 'stat-k', k));
      box.appendChild(el('span', 'stat-v', v));
      container.appendChild(box);
    }
  }

  root.InkshiftRender = {
    renderChapterTabs,
    renderOpenCommissionTabs,
    renderPuzzleTabs,
    renderBoard,
    renderBoardGoals,
    renderOpenSpecPanel,
    renderTargetMiniGrid,
    renderWordStatuses,
    renderFeedback,
    renderLetterTray,
    renderProofTrail,
    renderCompletionStats,
  };
})(typeof window !== 'undefined' ? window : globalThis);

(function (root) {
  'use strict';

  const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function renderPuzzleTabs(container, puzzles, currentId, records, onSelect) {
    container.replaceChildren();
    for (const p of puzzles) {
      const rec = records[p.id];
      const btn = el('button', 'puzzle-tab' + (p.id === currentId ? ' active' : ''));
      btn.type = 'button';
      btn.dataset.puzzleId = String(p.id);
      btn.appendChild(el('span', null, `${p.id}. ${p.title}`));
      if (rec && rec.medal) {
        const symbol = rec.medal === 'gold' ? '★' : '✓';
        btn.appendChild(el('span', 'tab-medal', symbol));
      }
      btn.addEventListener('click', () => onSelect(p.id));
      container.appendChild(btn);
    }
  }

  function renderBoard(container, game, options, onSelectCell) {
    const { layout, state, selectedCell, lastHint } = game;
    const tileSize = layout.rows >= 4 || layout.cols >= 4 ? 68 : 78;
    const tileFont = layout.rows >= 4 || layout.cols >= 4 ? 30 : 35;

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
        const matched = ch === cell.target;
        const classes = ['tile-btn'];
        if (cell.isPivot) classes.push('is-pivot');
        if (matched) classes.push('is-matched');
        if (cellIdx === selectedCell && !game.solved) classes.push('is-selected');
        if (lastHint && lastHint.cellIndex === cellIdx) classes.push('is-hinted');

        if (options.animCell === cellIdx && options.animClass) {
          classes.push(options.animClass);
        }

        const btn = el('button', classes.join(' '));
        btn.type = 'button';
        btn.dataset.cellIndex = String(cellIdx);
        btn.setAttribute(
          'aria-label',
          `Row ${r + 1} Column ${c + 1}, letter ${ch}, target ${cell.target}${cell.isPivot ? ', Brass Pivot shared tile' : ''}`
        );

        btn.appendChild(document.createTextNode(ch));

        if (cell.isPivot) {
          const badge = el('span', 'tile-pivot-badge', '❖');
          badge.title = 'Brass Pivot: shared by intersecting words';
          btn.appendChild(badge);
        }

        if (matched) {
          btn.appendChild(el('span', 'tile-match-badge', '✓'));
        } else {
          btn.appendChild(el('span', 'tile-target-hint', `→${cell.target}`));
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
    container.style.gridTemplateColumns = `repeat(${layout.cols}, 24px)`;
    container.replaceChildren();

    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        const cellIdx = layout.cellMap.get(`${r},${c}`);
        if (cellIdx === undefined) {
          container.appendChild(el('div', 'mini-void'));
          continue;
        }
        const cell = layout.cells[cellIdx];
        const classes = ['mini-cell'];
        if (cell.isPivot) classes.push('is-pivot');
        if (state[cellIdx] === cell.target) classes.push('is-matched');
        container.appendChild(el('div', classes.join(' '), cell.target));
      }
    }
  }

  function renderWordStatuses(container, words) {
    container.replaceChildren();
    for (const w of words) {
      const li = el('li', 'word-status-item' + (w.matched ? ' is-matched' : ''));
      const left = el('div');
      const dirBadge = w.dir === 'H' ? '→ Across' : '↓ Down';
      const labelText = w.label.toLowerCase() === (w.dir === 'H' ? 'across' : 'down')
        ? dirBadge
        : `${w.dir === 'H' ? '→' : '↓'} ${w.label}`;
      left.appendChild(el('div', 'word-status-label', labelText));
      left.appendChild(el('strong', null, `${w.current} → ${w.target}`));
      li.appendChild(left);
      li.appendChild(el('span', null, w.matched ? '✓' : '·'));
      container.appendChild(li);
    }
  }

  function renderFeedback(barEl, badgeEl, titleEl, detailEl, wordsEl, feedback) {
    barEl.dataset.kind = feedback.kind || 'info';
    const labels = {
      info: 'READY',
      valid: 'VALID',
      pivot: 'PIVOT SHIFT',
      win: 'SOLVED',
      error: 'BLOCKED',
      hint: 'HINT',
    };
    badgeEl.textContent = labels[feedback.kind] || 'INFO';
    titleEl.textContent = feedback.title;
    detailEl.textContent = feedback.detail;

    wordsEl.replaceChildren();
    if (feedback.perWord && feedback.perWord.length > 0) {
      for (const w of feedback.perWord) {
        const chip = el(
          'span',
          'word-check-chip ' + (w.valid ? 'ok' : 'bad'),
          `${w.valid ? '✓' : '✗'} ${w.label}: ${w.after}`
        );
        wordsEl.appendChild(chip);
      }
    }
  }

  function renderLetterTray(container, game, onTypeLetter) {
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
      listEl.appendChild(el('li', 'trail-empty', 'Make your first move to record the proof.'));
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

  root.InkshiftRender = {
    renderPuzzleTabs,
    renderBoard,
    renderTargetMiniGrid,
    renderWordStatuses,
    renderFeedback,
    renderLetterTray,
    renderProofTrail,
  };
})(typeof window !== 'undefined' ? window : globalThis);

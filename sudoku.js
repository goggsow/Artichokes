/* ============================================================
   СУДОКУ — полностью автономный модуль (v3)
   Контейнер: #sudoku-root внутри #sudoku-screen
   ============================================================ */

(function () {
  'use strict';

  const DIFFICULTIES = {
    easy:   { label: 'Лёгкий',  remove: 36 },
    medium: { label: 'Средний', remove: 45 },
    hard:   { label: 'Сложный', remove: 54 }
  };
  const DIFF_ORDER = new Array('easy', 'medium', 'hard');

  const STORAGE_KEY = 'mini-games:sudoku:save';
  const MAX_MISTAKES = 3;

  const root = document.getElementById('sudoku-root');
  if (!root) return;

  const state = {
    difficulty: 'easy',
    solution: new Array(),
    puzzle: new Array(),
    grid: new Array(),
    notes: new Array(),
    selected: null,
    mistakes: 0,
    notesMode: false,
    finished: false,
    win: false,
    elapsed: 0,
    timerId: null,
    isChallenge: false,
    challengeDateKey: null,
    challengeSeed: null,
    rng: null
  };

  /* ============================================================
     ГЕНЕРАЦИЯ СУДОКУ
     ============================================================ */
  function emptyGrid() {
    return Array.from({ length: 9 }, () => Array(9).fill(0));
  }

  function cloneGrid(g) {
    return g.map(row => row.slice());
  }

  function rand() {
    return state.rng ? state.rng() : Math.random();
  }

  function canPlace(board, r, c, v) {
    for (let i = 0; i < 9; i++) {
      if (board.at(r).at(i) === v) return false;
      if (board.at(i).at(c) === v) return false;
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let dr = 0; dr < 3; dr++) {
      for (let dc = 0; dc < 3; dc++) {
        if (board.at(br + dr).at(bc + dc) === v) return false;
      }
    }
    return true;
  }

  function shuffledNumbers() {
    const arr = new Array(1, 2, 3, 4, 5, 6, 7, 8, 9);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = arr.at(i);
      arr[i] = arr.at(j);
      arr[j] = tmp;
    }
    return arr;
  }

  function fillBoard(board) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board.at(r).at(c) === 0) {
          for (const v of shuffledNumbers()) {
            if (canPlace(board, r, c, v)) {
              board[r][c] = v;
              if (fillBoard(board)) return true;
              board[r][c] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  }

  function countSolutions(board, limit) {
    let count = 0;
    let aborted = false;

    function solve() {
      if (aborted) return;
      let bestR = -1, bestC = -1, bestCandidates = null;

      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (board.at(r).at(c) === 0) {
            const cand = new Array();
            for (let v = 1; v <= 9; v++) {
              if (canPlace(board, r, c, v)) cand.push(v);
            }
            if (cand.length === 0) return;
            if (!bestCandidates || cand.length < bestCandidates.length) {
              bestR = r; bestC = c; bestCandidates = cand;
              if (cand.length === 1) break;
            }
          }
        }
        if (bestCandidates && bestCandidates.length === 1) break;
      }

      if (bestR === -1) {
        count++;
        if (count >= limit) aborted = true;
        return;
      }

      for (const v of bestCandidates) {
        board[bestR][bestC] = v;
        solve();
        board[bestR][bestC] = 0;
        if (aborted) return;
      }
    }

    solve();
    return count;
  }

  function generatePuzzle(difficulty) {
    const solution = emptyGrid();
    fillBoard(solution);

    const puzzle = cloneGrid(solution);
    const targetRemove = DIFFICULTIES[difficulty].remove;

    const positions = new Array();
    for (let r = 0; r < 9; r++)
      for (let c = 0; c < 9; c++)
        positions.push(new Array(r, c));

    for (let i = positions.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = positions.at(i);
      positions[i] = positions.at(j);
      positions[j] = tmp;
    }

    let removed = 0;
    for (const pos of positions) {
      const r = pos.at(0), c = pos.at(1);
      if (removed >= targetRemove) break;
      const backup = puzzle.at(r).at(c);
      if (backup === 0) continue;

      puzzle[r][c] = 0;
      const solutions = countSolutions(cloneGrid(puzzle), 2);
      if (solutions !== 1) {
        puzzle[r][c] = backup;
      } else {
        removed++;
      }
    }

    return { puzzle, solution };
  }

  /* ============================================================
     СОХРАНЕНИЕ / ЗАГРУЗКА
     ============================================================ */
  function saveState() {
    if (state.isChallenge) return;

    if (state.finished) {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
      return;
    }
    const data = {
      difficulty: state.difficulty,
      puzzle: state.puzzle,
      solution: state.solution,
      grid: state.grid,
      notes: state.notes.map(row => row.map(set => Array.from(set))),
      mistakes: state.mistakes,
      elapsed: state.elapsed,
      selected: state.selected
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.grid) || data.grid.length !== 9) return false;

      state.difficulty = data.difficulty || 'easy';
      state.puzzle = data.puzzle;
      state.solution = data.solution;
      state.grid = data.grid;
      state.notes = (data.notes || emptyGrid()).map(row =>
        row.map(arr => new Set(Array.isArray(arr) ? arr : new Array()))
      );
      state.mistakes = data.mistakes || 0;
      state.elapsed = data.elapsed || 0;
      state.selected = data.selected || null;
      state.finished = false;
      state.win = false;
      state.isChallenge = false;
      state.challengeDateKey = null;
      state.challengeSeed = null;
      state.rng = null;
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearSaved() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  }

  /* ============================================================
     ПОСТРОЕНИЕ UI
     ============================================================ */
  let el = {};

  function buildUI() {
    root.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'sd-wrap';

    const diffBar = document.createElement('div');
    diffBar.className = 'sd-diffbar';
    DIFF_ORDER.forEach(key => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sd-diff-btn';
      btn.textContent = DIFFICULTIES[key].label;
      btn.dataset.diff = key;
      btn.addEventListener('click', () => {
        state.isChallenge = false;
        state.rng = null;
        state.difficulty = key;
        updateDiffButtons();
        newGame();
      });
      diffBar.appendChild(btn);
    });

    const stats = document.createElement('div');
    stats.className = 'sd-stats';

    const mistakesBox = document.createElement('div');
    mistakesBox.className = 'sd-stat';
    mistakesBox.innerHTML = '<span class="sd-stat__label">Ошибки</span>';
    const mistakesVal = document.createElement('span');
    mistakesVal.className = 'sd-stat__value sd-mistakes';
    mistakesVal.textContent = '0 / 3';
    mistakesBox.appendChild(mistakesVal);

    const timeBox = document.createElement('div');
    timeBox.className = 'sd-stat';
    timeBox.innerHTML = '<span class="sd-stat__label">Время</span>';
    const timeVal = document.createElement('span');
    timeVal.className = 'sd-stat__value sd-time';
    timeVal.textContent = '0:00';
    timeBox.appendChild(timeVal);

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'sd-new-btn';
    newBtn.textContent = '⟳ Новая игра';
    newBtn.addEventListener('click', () => {
      state.isChallenge = false;
      state.rng = null;
      newGame();
    });

    stats.append(mistakesBox, timeBox, newBtn);

    const boardWrap = document.createElement('div');
    boardWrap.className = 'sd-board-wrap';
    const board = document.createElement('div');
    board.className = 'sd-board';
    boardWrap.appendChild(board);

    const pad = document.createElement('div');
    pad.className = 'sd-pad';

    const digitsRow = document.createElement('div');
    digitsRow.className = 'sd-digits';
    for (let i = 1; i <= 9; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sd-digit-btn';
      b.dataset.num = String(i);
      b.innerHTML =
        `<span class="sd-digit-num">${i}</span>` +
        `<span class="sd-digit-count">9</span>`;
      b.addEventListener('click', () => onNumberInput(i));
      digitsRow.appendChild(b);
    }

    const controlsRow = document.createElement('div');
    controlsRow.className = 'sd-controls';

    const eraseBtn = document.createElement('button');
    eraseBtn.type = 'button';
    eraseBtn.className = 'sd-ctrl-btn sd-erase';
    eraseBtn.textContent = '🧽 Ластик';
    eraseBtn.addEventListener('click', onErase);

    const notesBtn = document.createElement('button');
    notesBtn.type = 'button';
    notesBtn.className = 'sd-ctrl-btn sd-notes-btn';
    notesBtn.textContent = '✏️ Заметки';
    notesBtn.addEventListener('click', () => setNotesMode(!state.notesMode));

    const boostBtn = document.createElement('button');
    boostBtn.type = 'button';
    boostBtn.className = 'boost-btn';
    boostBtn.dataset.boostId = 'sudokuHint';
    boostBtn.innerHTML = '💡 Подсказка <span class="boost-count">0</span>';
    boostBtn.addEventListener('click', useHintBoost);

    controlsRow.append(eraseBtn, notesBtn, boostBtn);
    pad.append(digitsRow, controlsRow);

    const overlay = document.createElement('div');
    overlay.className = 'sd-overlay hidden';
    overlay.innerHTML =
      '<div class="sd-overlay__card">' +
        '<div class="sd-overlay__title"></div>' +
        '<div class="sd-overlay__text"></div>' +
        '<button type="button" class="sd-overlay__btn">Новая игра</button>' +
      '</div>';
    overlay.querySelector('.sd-overlay__btn').addEventListener('click', () => {
      state.isChallenge = false;
      state.rng = null;
      newGame();
    });

    wrap.append(diffBar, stats, boardWrap, pad, overlay);
    root.appendChild(wrap);

    el = {
      wrap,
      diffButtons: diffBar.querySelectorAll('.sd-diff-btn'),
      mistakes: mistakesVal,
      time: timeVal,
      board,
      digitBtns: digitsRow.querySelectorAll('.sd-digit-btn'),
      eraseBtn,
      notesBtn,
      boostBtn,
      overlay,
      overlayTitle: overlay.querySelector('.sd-overlay__title'),
      overlayText: overlay.querySelector('.sd-overlay__text')
    };
  }
  function updateDiffButtons() {
    el.diffButtons.forEach(b => {
      b.classList.toggle('active', b.dataset.diff === state.difficulty && !state.isChallenge);
    });
  }

  function setNotesMode(on) {
    state.notesMode = on;
    el.notesBtn.classList.toggle('active', on);
  }

  function computeCellSize() {
    const body = root.closest('.game-body');
    const pad = 24;
    const availW = (body ? body.clientWidth : window.innerWidth) - pad;
    const availH = (body ? body.clientHeight : window.innerHeight) - 210;
    const byW = Math.floor(availW / 9);
    const byH = Math.floor(availH / 9);
    return Math.max(28, Math.min(56, Math.min(byW, byH)));
  }

  /* ============================================================
     РЕНДЕР ПОЛЯ + СЧЁТЧИКИ ЦИФР
     ============================================================ */
  function renderBoard() {
    el.board.style.setProperty('--sd-cell', computeCellSize() + 'px');
    el.board.innerHTML = '';
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'sd-cell';
        cell.dataset.r = r;
        cell.dataset.c = c;
        if (c % 3 === 2 && c !== 8) cell.classList.add('sd-br');
        if (r % 3 === 2 && r !== 8) cell.classList.add('sd-bb');
        if (c % 3 === 0 && c !== 0) cell.classList.add('sd-bl');
        if (r % 3 === 0 && r !== 0) cell.classList.add('sd-bt');

        cell.addEventListener('click', () => onCellClick(r, c));
        el.board.appendChild(cell);
      }
    }
    paintBoard();
    updateDigitCounters();
  }

  function cellEl(r, c) {
    return el.board.children[r * 9 + c];
  }

  function paintBoard() {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const node = cellEl(r, c);
        node.classList.remove(
          'sd-given', 'sd-selected', 'sd-highlight', 'sd-same',
          'sd-error', 'sd-filled'
        );
        node.innerHTML = '';
      }
    }

    const sel = state.selected;
    const selVal = sel ? state.grid.at(sel.r).at(sel.c) : 0;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const node = cellEl(r, c);
        const v = state.grid.at(r).at(c);
        const given = state.puzzle.at(r).at(c) !== 0;

        if (given) node.classList.add('sd-given');
        if (v !== 0 && !given) node.classList.add('sd-filled');

        if (sel) {
          const sameRow = r === sel.r;
          const sameCol = c === sel.c;
          const sameBlock =
            Math.floor(r / 3) === Math.floor(sel.r / 3) &&
            Math.floor(c / 3) === Math.floor(sel.c / 3);
          if (sameRow || sameCol || sameBlock) {
            node.classList.add('sd-highlight');
          }
        }

        if (selVal !== 0 && v === selVal) {
          node.classList.add('sd-same');
        }

        if (sel && r === sel.r && c === sel.c) {
          node.classList.add('sd-selected');
        }

        if (v !== 0 && !given && v !== state.solution.at(r).at(c)) {
          node.classList.add('sd-error');
        }

        if (v !== 0) {
          node.textContent = String(v);
        } else {
          const notes = state.notes.at(r).at(c);
          if (notes && notes.size > 0) {
            const inner = document.createElement('span');
            inner.className = 'sd-notes';
            for (let n = 1; n <= 9; n++) {
              const s = document.createElement('span');
              s.className = 'sd-note' + (notes.has(n) ? ' visible' : '');
              s.textContent = notes.has(n) ? String(n) : '';
              inner.appendChild(s);
            }
            node.appendChild(inner);
          }
        }
      }
    }
  }

  function updateDigitCounters() {
    const counts = new Array(10).fill(0);
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const v = state.grid.at(r).at(c);
        if (v >= 1 && v <= 9) counts[v]++;
      }
    }

    el.digitBtns.forEach(btn => {
      const n = Number(btn.dataset.num);
      const remaining = Math.max(0, 9 - counts.at(n));
      const countEl = btn.querySelector('.sd-digit-count');
      if (countEl) countEl.textContent = remaining;
      btn.classList.toggle('sd-digit-done', remaining <= 0);
    });
  }

  /* ============================================================
     ВЗАИМОДЕЙСТВИЕ
     ============================================================ */
  function onCellClick(r, c) {
    if (state.finished) return;
    state.selected = { r, c };
    paintBoard();
    saveState();
  }

  function onNumberInput(n) {
    if (state.finished) return;
    const sel = state.selected;
    if (!sel) return;

    const { r, c } = sel;
    if (state.puzzle.at(r).at(c) !== 0) return;

    if (state.notesMode) {
      if (state.grid.at(r).at(c) !== 0) return;
      const set = state.notes.at(r).at(c);
      if (set.has(n)) set.delete(n);
      else set.add(n);
    } else {
      if (state.grid.at(r).at(c) === n) {
        state.grid[r][c] = 0;
        state.notes.at(r).at(c).clear();
      } else {
        state.grid[r][c] = n;
        state.notes.at(r).at(c).clear();
        clearNoteFromPeers(r, c, n);

        if (n !== state.solution.at(r).at(c)) {
          state.mistakes++;
          updateMistakesLabel();
          if (state.mistakes >= MAX_MISTAKES) {
            paintBoard();
            updateDigitCounters();
            loseGame();
            return;
          }
        }
      }
    }

    paintBoard();
    updateDigitCounters();
    saveState();
    checkWin();
  }

  function clearNoteFromPeers(r, c, n) {
    for (let i = 0; i < 9; i++) {
      state.notes.at(r).at(i).delete(n);
      state.notes.at(i).at(c).delete(n);
    }
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let dr = 0; dr < 3; dr++)
      for (let dc = 0; dc < 3; dc++)
        state.notes.at(br + dr).at(bc + dc).delete(n);
  }

  function onErase() {
    if (state.finished) return;
    const sel = state.selected;
    if (!sel) return;
    const { r, c } = sel;
    if (state.puzzle.at(r).at(c) !== 0) return;

    if (state.grid.at(r).at(c) !== 0) {
      state.grid[r][c] = 0;
    } else if (state.notes.at(r).at(c).size > 0) {
      state.notes.at(r).at(c).clear();
    }
    paintBoard();
    updateDigitCounters();
    saveState();
  }

  /* ============================================================
     БУСТ «ПОДСКАЗКА»
     ============================================================ */
  function useHintBoost() {
    if (state.finished) return;
    if (!window.MiniGames || !window.MiniGames.consumeBoost('sudokuHint')) {
      if (window.MiniGames) window.MiniGames.showToast('Нет подсказок. Купите в магазине!');
      return;
    }

    let target = null;
    if (state.selected) {
      const { r, c } = state.selected;
      if (state.puzzle.at(r).at(c) === 0 && state.grid.at(r).at(c) === 0) {
        target = { r, c };
      }
    }

    if (!target) {
      const empties = new Array();
      for (let r = 0; r < 9; r++)
        for (let c = 0; c < 9; c++)
          if (state.grid.at(r).at(c) === 0 && state.puzzle.at(r).at(c) === 0) empties.push({ r, c });
      if (empties.length === 0) {
        if (window.MiniGames) window.MiniGames.showToast('Нет пустых клеток!');
        return;
      }
      target = empties.at(Math.floor(Math.random() * empties.length));
    }

    const { r, c } = target;
    const correct = state.solution.at(r).at(c);
    state.grid[r][c] = correct;
    state.notes.at(r).at(c).clear();
    clearNoteFromPeers(r, c, correct);

    state.selected = { r, c };
    paintBoard();
    updateDigitCounters();
    saveState();

    if (window.MiniGames) window.MiniGames.showToast('💡 Подсказка использована');
    checkWin();
  }

  /* ============================================================
     ТАЙМЕР И СТАТИСТИКА
     ============================================================ */
  function startTimer() {
    stopTimer();
    state.timerId = setInterval(() => {
      state.elapsed++;
      updateTimeLabel();
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function updateTimeLabel() {
    const m = Math.floor(state.elapsed / 60);
    const s = state.elapsed % 60;
    el.time.textContent = m + ':' + String(s).padStart(2, '0');
  }

  function updateMistakesLabel() {
    el.mistakes.textContent = state.mistakes + ' / ' + MAX_MISTAKES;
  }

  /* ============================================================
     ПОБЕДА / ПОРАЖЕНИЕ
     ============================================================ */
  function checkWin() {
    for (let r = 0; r < 9; r++)
      for (let c = 0; c < 9; c++)
        if (state.grid.at(r).at(c) !== state.solution.at(r).at(c)) return;

    state.finished = true;
    state.win = true;
    stopTimer();

    const m = Math.floor(state.elapsed / 60);
    const s = state.elapsed % 60;
    const timeStr = `${m}:${String(s).padStart(2, '0')}`;

    if (state.isChallenge) {
      if (window.MiniGames && window.MiniGames.reportChallengeWin) {
        window.MiniGames.reportChallengeWin(state.challengeDateKey);
      }
      showOverlay('Испытание дня пройдено! 🎉', `Время: ${timeStr}`);
    } else {
      clearSaved();
      if (window.MiniGames) {
        window.MiniGames.reportWin('sudoku', state.difficulty);
      }
      showOverlay('Победа! 🎉', `Время: ${timeStr}`);
    }
  }

  function loseGame() {
    state.finished = true;
    state.win = false;
    stopTimer();

    if (!state.isChallenge) {
      clearSaved();
      if (window.MiniGames && window.MiniGames.reportLoss) {
        window.MiniGames.reportLoss('sudoku');
      }
    }
    showOverlay('Игра окончена', 'Слишком много ошибок (3)');
  }

  function showOverlay(title, text) {
    el.overlayTitle.textContent = title;
    el.overlayText.textContent = text;
    el.overlay.classList.remove('hidden');
  }

  /* ============================================================
     НОВАЯ ИГРА / ИСПЫТАНИЕ ДНЯ
     ============================================================ */
  function newGame() {
    stopTimer();
    clearSaved();
    el.overlay.classList.add('hidden');

    setTimeout(() => {
      const { puzzle, solution } = generatePuzzle(state.difficulty);

      state.puzzle = puzzle;
      state.solution = solution;
      state.grid = cloneGrid(puzzle);
      state.notes = emptyGrid().map(row => row.map(() => new Set()));
      state.mistakes = 0;
      state.selected = null;
      state.finished = false;
      state.win = false;
      state.elapsed = 0;

      updateDiffButtons();
      updateMistakesLabel();
      updateTimeLabel();
      setNotesMode(false);
      renderBoard();
      startTimer();
      saveState();
    }, 30);
  }

  function startChallenge(opts) {
    const { seed, dateKey } = opts;
    stopTimer();
    el.overlay.classList.add('hidden');

    state.isChallenge = true;
    state.challengeDateKey = dateKey;
    state.challengeSeed = seed;
    state.difficulty = 'hard';
    state.rng = window.MiniGames.makeRng(seed);

    setTimeout(() => {
      const { puzzle, solution } = generatePuzzle('hard');

      state.puzzle = puzzle;
      state.solution = solution;
      state.grid = cloneGrid(puzzle);
      state.notes = emptyGrid().map(row => row.map(() => new Set()));
      state.mistakes = 0;
      state.selected = null;
      state.finished = false;
      state.win = false;
      state.elapsed = 0;

      updateDiffButtons();
      updateMistakesLabel();
      updateTimeLabel();
      setNotesMode(false);
      renderBoard();
      startTimer();
    }, 30);
  }

  function continueGame() {
    if (!loadState()) return false;
    updateDiffButtons();
    updateMistakesLabel();
    updateTimeLabel();
    setNotesMode(false);
    renderBoard();
    if (!state.finished) startTimer();
    return true;
  }

  /* ============================================================
     КЛАВИАТУРА И РЕСАЙЗ
     ============================================================ */
  function onKeyDown(e) {
    if (state.finished) return;
    if (e.key >= '1' && e.key <= '9') {
      onNumberInput(Number(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      onErase();
    } else if (e.key === 'n' || e.key === 'N') {
      setNotesMode(!state.notesMode);
    } else if (state.selected && e.key.startsWith('Arrow')) {
      const sel = state.selected;
      let r = sel.r, c = sel.c;
      if (e.key === 'ArrowUp') r = (r + 8) % 9;
      if (e.key === 'ArrowDown') r = (r + 1) % 9;
      if (e.key === 'ArrowLeft') c = (c + 8) % 9;
      if (e.key === 'ArrowRight') c = (c + 1) % 9;
      state.selected = { r, c };
      paintBoard();
    }
  }
  document.addEventListener('keydown', onKeyDown);

  let sdResizeRaf = null;
  window.addEventListener('resize', () => {
    if (sdResizeRaf) cancelAnimationFrame(sdResizeRaf);
    sdResizeRaf = requestAnimationFrame(() => {
      if (el.board) el.board.style.setProperty('--sd-cell', computeCellSize() + 'px');
    });
  });

  /* ============================================================
     ЗАПУСК
     ============================================================ */
  function init() {
    if (!el.wrap) buildUI();

    if (window.MiniGames && el.boostBtn) {
      const badge = el.boostBtn.querySelector('.boost-count');
      if (badge) badge.textContent = window.MiniGames.getBoost('sudokuHint');
      el.boostBtn.classList.toggle('boost-empty', window.MiniGames.getBoost('sudokuHint') <= 0);
    }

    state.isChallenge = false;
    state.rng = null;
    if (!continueGame()) {
      newGame();
    }
  }

  window.Sudoku = {
    init,
    newGame,
    startChallenge
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (!root.dataset.sdInit) {
        root.dataset.sdInit = '1';
        init();
      }
    });
  } else {
    if (!root.dataset.sdInit) {
      root.dataset.sdInit = '1';
      init();
    }
  }
})();
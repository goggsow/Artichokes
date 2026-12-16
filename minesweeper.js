/* ============================================================
   САПЁР — полностью автономный модуль (v3)
   Новое:
     - long-press 220 мс, vibrate(25), допуск сдвига 18px
     - Chording: клик по открытой цифре с нужным кол-вом флагов
       открывает всех соседей
     - большие поля прокручиваются (через .ms-board-wrap { overflow: auto })
   ============================================================ */

(function () {
  'use strict';

  const DIFFICULTIES = {
    beginner:     { label: 'Новичок',  rows: 9,  cols: 9,  mines: 10 },
    intermediate: { label: 'Любитель', rows: 12, cols: 12, mines: 25 },
    expert:       { label: 'Профи',    rows: 15, cols: 15, mines: 45 }
  };
  const DIFF_ORDER = ['beginner', 'intermediate', 'expert'];

  const STORAGE_KEY = 'mini-games:minesweeper:best';
  const LONG_PRESS_MS = 220;
  const MOVE_CANCEL_PX = 18;
  const MIN_CELL_PX = 28; // минимум для читаемости, дальше — прокрутка

  const root = document.getElementById('minesweeper-root');
  if (!root) {
    console.warn('minesweeper: не найден #minesweeper-root');
    return;
  }

  const state = {
    difficulty: 'beginner',
    rows: 0,
    cols: 0,
    mines: 0,
    board: [],
    started: false,
    finished: false,
    win: false,
    flagsPlaced: 0,
    revealedCount: 0,
    timerId: null,
    seconds: 0,
    mode: 'dig',
    longPressTimer: null,
    longPressTarget: null,
    suppressClick: false
  };

  /* ============================================================
     ЛУЧШЕЕ ВРЕМЯ
     ============================================================ */
  function loadBestTimes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }
  function saveBestTimes(obj) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(obj)); } catch (e) {}
  }
  function getBest(diff) { return loadBestTimes()[diff] || null; }
  function tryUpdateBest(diff, seconds) {
    const best = loadBestTimes();
    const prev = best[diff];
    if (prev == null || seconds < prev) {
      best[diff] = seconds;
      saveBestTimes(best);
      return true;
    }
    return false;
  }

  /* ============================================================
     РЕНДЕР: КАРКАС
     ============================================================ */
  let el = {};

  function buildUI() {
    root.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'ms-wrap';

    /* --- Панель сложности --- */
    const diffBar = document.createElement('div');
    diffBar.className = 'ms-diffbar';
    DIFF_ORDER.forEach(key => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ms-diff-btn' + (key === state.difficulty ? ' active' : '');
      btn.textContent = DIFFICULTIES[key].label;
      btn.dataset.diff = key;
      btn.addEventListener('click', () => {
        state.difficulty = key;
        updateDiffButtons();
        newGame();
      });
      diffBar.appendChild(btn);
    });

    /* --- Статистика --- */
    const stats = document.createElement('div');
    stats.className = 'ms-stats';

    const minesBox = document.createElement('div');
    minesBox.className = 'ms-stat';
    minesBox.innerHTML = '<span class="ms-stat__label">Мины</span>';
    const minesVal = document.createElement('span');
    minesVal.className = 'ms-stat__value ms-mines';
    minesVal.textContent = '0';
    minesBox.appendChild(minesVal);

    const timeBox = document.createElement('div');
    timeBox.className = 'ms-stat';
    timeBox.innerHTML = '<span class="ms-stat__label">Время</span>';
    const timeVal = document.createElement('span');
    timeVal.className = 'ms-stat__value ms-time';
    timeVal.textContent = '0';
    timeBox.appendChild(timeVal);

    const bestBox = document.createElement('div');
    bestBox.className = 'ms-stat';
    bestBox.innerHTML = '<span class="ms-stat__label">Рекорд</span>';
    const bestVal = document.createElement('span');
    bestVal.className = 'ms-stat__value ms-best';
    bestVal.textContent = '—';
    bestBox.appendChild(bestVal);

    stats.append(minesBox, timeBox, bestBox);

    /* --- Режим + буст --- */
    const modeBar = document.createElement('div');
    modeBar.className = 'ms-modebar';

    const digBtn = document.createElement('button');
    digBtn.type = 'button';
    digBtn.className = 'ms-mode-btn active';
    digBtn.textContent = '⛏️ Копать';
    digBtn.dataset.mode = 'dig';

    const flagBtn = document.createElement('button');
    flagBtn.type = 'button';
    flagBtn.className = 'ms-mode-btn';
    flagBtn.textContent = '🚩 Флаг';
    flagBtn.dataset.mode = 'flag';

    [digBtn, flagBtn].forEach(btn => {
      btn.addEventListener('click', () => setMode(btn.dataset.mode));
    });

    const boostBtn = document.createElement('button');
    boostBtn.type = 'button';
    boostBtn.className = 'boost-btn';
    boostBtn.dataset.boostId = 'minesweeperScanner';
    boostBtn.innerHTML = '🔎 Сканер <span class="boost-count">0</span>';
    boostBtn.addEventListener('click', useScannerBoost);

    modeBar.append(digBtn, flagBtn, boostBtn);

    /* --- Новая игра --- */
    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'ms-new-btn';
    newBtn.textContent = '⟳ Новая игра';
    newBtn.addEventListener('click', newGame);

    /* --- Поле --- */
    const boardWrap = document.createElement('div');
    boardWrap.className = 'ms-board-wrap';
    const board = document.createElement('div');
    board.className = 'ms-board';
    boardWrap.appendChild(board);

    /* --- Оверлей --- */
    const overlay = document.createElement('div');
    overlay.className = 'ms-overlay hidden';
    overlay.innerHTML =
      '<div class="ms-overlay__card">' +
        '<div class="ms-overlay__title"></div>' +
        '<div class="ms-overlay__text"></div>' +
        '<button type="button" class="ms-overlay__btn">Новая игра</button>' +
      '</div>';
    overlay.querySelector('.ms-overlay__btn').addEventListener('click', newGame);

    wrap.append(diffBar, stats, modeBar, newBtn, boardWrap, overlay);
    root.appendChild(wrap);

    el = {
      wrap,
      diffButtons: diffBar.querySelectorAll('.ms-diff-btn'),
      mines: minesVal,
      time: timeVal,
      best: bestVal,
      modeButtons: modeBar.querySelectorAll('.ms-mode-btn'),
      boostBtn,
      board,
      boardWrap,
      overlay,
      overlayTitle: overlay.querySelector('.ms-overlay__title'),
      overlayText: overlay.querySelector('.ms-overlay__text')
    };
  }

  function updateDiffButtons() {
    el.diffButtons.forEach(b => {
      b.classList.toggle('active', b.dataset.diff === state.difficulty);
    });
  }

  function setMode(mode) {
    state.mode = mode;
    el.modeButtons.forEach(b => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
  }

  /* ============================================================
     ИНИЦИАЛИЗАЦИЯ ИГРЫ
     ============================================================ */
  function newGame() {
    stopTimer();
    const cfg = DIFFICULTIES[state.difficulty];
    state.rows = cfg.rows;
    state.cols = cfg.cols;
    state.mines = cfg.mines;
    state.board = [];
    state.started = false;
    state.finished = false;
    state.win = false;
    state.flagsPlaced = 0;
    state.revealedCount = 0;
    state.seconds = 0;
    state.suppressClick = false;

    for (let r = 0; r < state.rows; r++) {
      const row = [];
      for (let c = 0; c < state.cols; c++) {
        row.push({ mine: false, revealed: false, flagged: false, adjacent: 0 });
      }
      state.board.push(row);
    }

    el.overlay.classList.add('hidden');

    renderBoard();
    updateStats();
    updateBestLabel();
    setMode(state.mode);
  }

  /* ============================================================
     ГЕНЕРАЦИЯ МИН
     ============================================================ */
  function placeMines(safeR, safeC) {
    const forbidden = new Set();
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const r = safeR + dr;
        const c = safeC + dc;
        if (r >= 0 && r < state.rows && c >= 0 && c < state.cols) {
          forbidden.add(r + ',' + c);
        }
      }
    }

    const candidates = [];
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (!forbidden.has(r + ',' + c)) candidates.push([r, c]);
      }
    }

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    let placed = 0;
    for (let i = 0; i < candidates.length && placed < state.mines; i++) {
      const [r, c] = candidates[i];
      state.board[r][c].mine = true;
      placed++;
    }

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (state.board[r][c].mine) continue;
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols &&
                state.board[nr][nc].mine) count++;
          }
        }
        state.board[r][c].adjacent = count;
      }
    }
  }

  /* ============================================================
     РЕНДЕР ПОЛЯ
     ============================================================ */
  function renderBoard() {
    const board = el.board;
    board.innerHTML = '';

    const cellSize = computeCellSize();
    board.style.setProperty('--ms-cols', state.cols);
    board.style.setProperty('--ms-rows', state.rows);
    board.style.setProperty('--ms-cell', cellSize + 'px');

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'ms-cell';
        cell.dataset.r = r;
        cell.dataset.c = c;
        cell.setAttribute('aria-label', `Клетка ${r + 1},${c + 1}`);
        attachCellHandlers(cell);
        board.appendChild(cell);
      }
    }
  }

  // Размер клетки:
  // - не меньше MIN_CELL_PX
  // - если не вписывается по ширине — берём MIN_CELL_PX, контейнер прокручивается
  // - по высоте всегда стараемся вписать
  function computeCellSize() {
    const body = root.closest('.game-body');
    const pad = 20;
    const availW = (body ? body.clientWidth : window.innerWidth) - pad;
    const availH = (body ? body.clientHeight : window.innerHeight) - 220;

    const byW = Math.floor(availW / state.cols);
    const byH = Math.floor(availH / state.rows);

    // Если вписывается — берём min(byW, byH), но не больше 46
    let size = Math.min(byW, byH, 46);
    // Если по ширине не вписывается — ставим минимум, будет прокрутка
    if (byW < MIN_CELL_PX) size = MIN_CELL_PX;
    // По высоте всё равно хотим видеть целиком — ограничимся минимумом
    size = Math.max(MIN_CELL_PX, size);
    return size;
  }

  function cellEl(r, c) {
    return el.board.children[r * state.cols + c];
  }

  function updateCell(r, c) {
    const data = state.board[r][c];
    const node = cellEl(r, c);
    if (!node) return;

    node.classList.toggle('revealed', data.revealed);
    node.classList.toggle('flagged', data.flagged);
    node.classList.toggle('mine', data.revealed && data.mine);

    if (data.revealed && !data.mine) {
      node.textContent = data.adjacent > 0 ? String(data.adjacent) : '';
      node.dataset.adj = data.adjacent > 0 ? String(data.adjacent) : '0';
    } else if (data.flagged && !data.revealed) {
      node.textContent = '🚩';
      node.dataset.adj = '';
    } else if (data.revealed && data.mine) {
      node.textContent = '💣';
      node.dataset.adj = '';
    } else {
      node.textContent = '';
      node.dataset.adj = '';
    }
  }

  function updateAllCells() {
    for (let r = 0; r < state.rows; r++)
      for (let c = 0; c < state.cols; c++)
        updateCell(r, c);
  }

  /* ============================================================
     ОБРАБОТЧИКИ: long-press 220мс, vibrate, chording
     ============================================================ */
  function vibrate(ms) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (e) {}
  }

  function attachCellHandlers(node) {
    const r = Number(node.dataset.r);
    const c = Number(node.dataset.c);

    node.addEventListener('pointerdown', (e) => {
      if (state.finished) return;

      // Правая кнопка мыши — сразу флаг
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') {
        e.preventDefault();
        toggleFlag(r, c);
        return;
      }

      const startX = e.clientX;
      const startY = e.clientY;

      clearLongPress();
      state.longPressTarget = { r, c };
      state.longPressTimer = setTimeout(() => {
        state.longPressTimer = null;
        if (state.longPressTarget) {
          toggleFlag(r, c);
          state.suppressClick = true;
        }
      }, LONG_PRESS_MS);

      const moveHandler = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
          clearLongPress();
        }
      };
      const upHandler = () => {
        node.removeEventListener('pointermove', moveHandler);
        node.removeEventListener('pointerup', upHandler);
        node.removeEventListener('pointercancel', upHandler);
        clearLongPress();
      };
      node.addEventListener('pointermove', moveHandler);
      node.addEventListener('pointerup', upHandler);
      node.addEventListener('pointercancel', upHandler);
    });

    node.addEventListener('click', (e) => {
      if (state.finished) return;
      if (state.suppressClick) {
        state.suppressClick = false;
        return;
      }
      if (state.mode === 'flag') {
        toggleFlag(r, c);
      } else {
        // Chording: если клик по открытой цифре — пробуем открыть соседей
        const cell = state.board[r][c];
        if (cell.revealed && cell.adjacent > 0) {
          chord(r, c);
        } else {
          dig(r, c);
        }
      }
    });

    node.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (state.finished) return;
      toggleFlag(r, c);
    });
  }

  function clearLongPress() {
    if (state.longPressTimer) {
      clearTimeout(state.longPressTimer);
      state.longPressTimer = null;
    }
    state.longPressTarget = null;
  }

  /* ============================================================
     CHORDING
     ============================================================ */
  function chord(r, c) {
    const cell = state.board[r][c];
    if (!cell.revealed || cell.adjacent === 0) return;

    // Считаем флаги вокруг
    let flags = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= state.rows || nc < 0 || nc >= state.cols) continue;
        if (state.board[nr][nc].flagged) flags++;
      }
    }

    if (flags !== cell.adjacent) return;

    // Открываем всех неоткрытых нефлаговых соседей
    let hitMine = false;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nr >= state.rows || nc < 0 || nc >= state.cols) continue;
        const nb = state.board[nr][nc];
        if (nb.revealed || nb.flagged) continue;

        if (nb.mine) {
          nb.revealed = true;
          hitMine = true;
        } else {
          floodReveal(nr, nc);
        }
      }
    }

    updateAllCells();

    if (hitMine) {
      // Найдём первую открытую мину, чтобы подсветить
      for (let rr = 0; rr < state.rows && !state.finished; rr++) {
        for (let cc = 0; cc < state.cols; cc++) {
          const nb = state.board[rr][cc];
          if (nb.mine && nb.revealed) {
            loseGame(rr, cc);
            return;
          }
        }
      }
      return;
    }

    checkWin();
  }

  /* ============================================================
     ИГРОВАЯ ЛОГИКА
     ============================================================ */
  function startTimer() {
    stopTimer();
    state.seconds = 0;
    updateTimerLabel();
    state.timerId = setInterval(() => {
      state.seconds++;
      updateTimerLabel();
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function updateTimerLabel() {
    el.time.textContent = String(state.seconds);
  }

  function updateStats() {
    const remaining = state.mines - state.flagsPlaced;
    el.mines.textContent = String(remaining);
    updateTimerLabel();
  }

  function updateBestLabel() {
    const best = getBest(state.difficulty);
    el.best.textContent = best != null ? best + ' с' : '—';
  }

  function toggleFlag(r, c) {
    if (state.finished) return;
    const cell = state.board[r][c];
    if (cell.revealed) return;

    cell.flagged = !cell.flagged;
    state.flagsPlaced += cell.flagged ? 1 : -1;
    if (cell.flagged) vibrate(25);
    updateCell(r, c);
    updateStats();
  }

  function dig(r, c) {
    if (state.finished) return;
    const cell = state.board[r][c];
    if (cell.revealed || cell.flagged) return;

    if (!state.started) {
      state.started = true;
      placeMines(r, c);
      startTimer();
    }

    if (cell.mine) {
      cell.revealed = true;
      updateCell(r, c);
      loseGame(r, c);
      return;
    }

    floodReveal(r, c);
    updateAllCells();
    checkWin();
  }

  function floodReveal(r, c) {
    const stack = [[r, c]];
    while (stack.length) {
      const [cr, cc] = stack.pop();
      if (cr < 0 || cr >= state.rows || cc < 0 || cc >= state.cols) continue;
      const cell = state.board[cr][cc];
      if (cell.revealed || cell.flagged || cell.mine) continue;

      cell.revealed = true;
      state.revealedCount++;

      if (cell.adjacent === 0) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = cr + dr, nc = cc + dc;
            if (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols) {
              const nb = state.board[nr][nc];
              if (!nb.revealed && !nb.flagged && !nb.mine) {
                stack.push([nr, nc]);
              }
            }
          }
        }
      }
    }
  }

  function checkWin() {
    const totalSafe = state.rows * state.cols - state.mines;
    if (state.revealedCount === totalSafe) {
      state.finished = true;
      state.win = true;
      stopTimer();

      for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
          if (state.board[r][c].mine && !state.board[r][c].flagged) {
            state.board[r][c].flagged = true;
            state.flagsPlaced++;
          }
        }
      }
      updateAllCells();
      updateStats();

      const isRecord = tryUpdateBest(state.difficulty, state.seconds);
      updateBestLabel();

      // Награда
      if (window.MiniGames) {
        window.MiniGames.reportWin('minesweeper', state.difficulty);
      }

      showOverlay(
        'Победа! 🎉',
        isRecord ? `Новый рекорд: ${state.seconds} с` : `Время: ${state.seconds} с`
      );
    }
  }

  function loseGame(hitR, hitC) {
    state.finished = true;
    state.win = false;
    stopTimer();

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.board[r][c];
        if (cell.mine && !cell.flagged) {
          cell.revealed = true;
        }
      }
    }
    updateAllCells();

    const hit = cellEl(hitR, hitC);
    if (hit) hit.classList.add('exploded');

    showOverlay('Взрыв 💥', `Время: ${state.seconds} с`);
  }

  function showOverlay(title, text) {
    el.overlayTitle.textContent = title;
    el.overlayText.textContent = text;
    el.overlay.classList.remove('hidden');
  }

  /* ============================================================
     БУСТ «СКАНЕР»
     ============================================================ */
  function useScannerBoost() {
    if (state.finished) return;
    if (!window.MiniGames || !window.MiniGames.consumeBoost('minesweeperScanner')) {
      if (window.MiniGames) window.MiniGames.showToast('Нет сканеров. Купите в магазине!');
      return;
    }

    if (!state.started) {
      // Стартуем с безопасного клика
      const r = Math.floor(Math.random() * state.rows);
      const c = Math.floor(Math.random() * state.cols);
      dig(r, c);
      if (window.MiniGames) window.MiniGames.showToast('🔎 Сканер: стартовая клетка открыта');
      return;
    }

    const safeCells = [];
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.board[r][c];
        if (!cell.revealed && !cell.flagged && !cell.mine) {
          safeCells.push({ r, c });
        }
      }
    }

    if (safeCells.length === 0) {
      if (window.MiniGames) window.MiniGames.showToast('Нет безопасных клеток!');
      return;
    }

    const pick = safeCells[Math.floor(Math.random() * safeCells.length)];
    floodReveal(pick.r, pick.c);
    updateAllCells();
    checkWin();

    if (window.MiniGames) window.MiniGames.showToast('🔎 Сканер: клетка открыта');
  }

  /* ============================================================
     ПЕРЕСЧЁТ РАЗМЕРА
     ============================================================ */
  let resizeRaf = null;
  function onResize() {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      if (!el.board) return;
      const size = computeCellSize();
      el.board.style.setProperty('--ms-cell', size + 'px');
    });
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  /* ============================================================
     ЗАПУСК
     ============================================================ */
  function init() {
    buildUI();

    if (window.MiniGames && el.boostBtn) {
      const badge = el.boostBtn.querySelector('.boost-count');
      if (badge) badge.textContent = window.MiniGames.getBoost('minesweeperScanner');
      el.boostBtn.classList.toggle('boost-empty', window.MiniGames.getBoost('minesweeperScanner') <= 0);
    }

    newGame();
  }

  window.Minesweeper = { init, newGame };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (!root.dataset.msInit) {
        root.dataset.msInit = '1';
        init();
      }
    });
  } else {
    if (!root.dataset.msInit) {
      root.dataset.msInit = '1';
      init();
    }
  }
})();
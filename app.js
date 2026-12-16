/* ============================================================
   ОФЛАЙН-СБОРНИК МИНИ-ИГР — ЯДРО v4
   ============================================================ */

(function () {
  'use strict';

  /* ============================================================
     КОНФИГ SUPABASE (впишите свои ключи при необходимости)
     ============================================================ */
  const PROJECT_ID = 'zzitqjpgeqjixwkvwwwf';
  const SUPABASE_CONFIG = {
    url: 'https://' + PROJECT_ID + '.supabase.co',
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp6aXRxanBnZXFqaXh3a3Z3dndmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc0MjM4MzMsImV4cCI6MjExMjk5OTgzM30.nAtxWWt4SgNM7pqcssCmx39GiAXqdRcZOvbCuZyPq9Y'
  };
  window.SUPABASE_CONFIG = SUPABASE_CONFIG;

  const SUPABASE_ENABLED = !!(SUPABASE_CONFIG.url && SUPABASE_CONFIG.anonKey);

  /* ============================================================
     КОНСТАНТЫ
     ============================================================ */
  const BACKGROUNDS = new Array('light', 'dark', 'oled', 'sepia', 'forest', 'navy');

  const ACCENTS = {
    blue:    { color: '#4f7cff', accent: '#ff9f43' },
    emerald: { color: '#12b76a', accent: '#ff9f43' },
    purple:  { color: '#8b5cf6', accent: '#ff9f43' },
    orange:  { color: '#f97316', accent: '#60a5fa' },
    pink:    { color: '#ec4899', accent: '#38bdf8' },
    retro:   { color: '#22c55e', accent: '#b6ff6b' }
  };

  const KEYS = {
    theme:     'mini-games:theme:v2',
    economy:   'mini-games:economy:v1',
    daily:     'mini-games:daily:v1',
    boosts:    'mini-games:boosts:v1',
    rating:    'mini-games:rating:v1',
    challenge: 'mini-games:daily-challenge:v1',
    profile:   'mini-games:profile:v1',
    chests:    'mini-games:chests:v1'
  };

  const REWARDS = {
    sudoku:      { easy: 10, medium: 20, hard: 35 },
    minesweeper: { beginner: 10, intermediate: 25, expert: 50 },
    chess:       { easy: 15, medium: 30, hard: 60 }
  };

  const RATING_START = 1000;
  const RATING_WIN = {
    sudoku: { easy: 15, medium: 25, hard: 40 },
    chess:  { easy: 15, medium: 25, hard: 40 }
  };
  const RATING_LOSS = -10;

  const LEAGUES = new Array(
    { name: 'Бронза',  icon: '🥉', min: 0 },
    { name: 'Серебро', icon: '🥈', min: 1200 },
    { name: 'Золото',  icon: '🥇', min: 1500 },
    { name: 'Платина', icon: '💎', min: 1800 },
    { name: 'Алмаз',   icon: '💠', min: 2100 },
    { name: 'Мастер',  icon: '👑', min: 2500 }
  );

  const STREAK_BONUS_EVERY = 10;
  const STREAK_BONUS_COINS = 50;

  const SHOP = {
    sudokuHint: {
      id: 'sudokuHint',
      label: '💡 Подсказка Судоку',
      price: 30,
      desc: 'Ставит правильную цифру в выбранную пустую клетку (или в случайную)'
    },
    minesweeperScanner: {
      id: 'minesweeperScanner',
      label: '🔎 Сканер Сапёра',
      price: 25,
      desc: 'Безопасно открывает одну случайную клетку без мины'
    }
  };
  const SHOP_ORDER = new Array('sudokuHint', 'minesweeperScanner');

  const DAILY_COINS = new Array(10, 15, 20, 30, 40, 55, 75);
  const DAILY_BOOST_CHANCE = 0.5;

  const CHALLENGE_REWARD = { coins: 60, rating: 40, boost: true };

  const AVATARS = new Array('🙂','😎','🤓','🦊','🐱','🐶','🦉','🐼','🦁','🐯','🐸','🦄','🐙','🌟','🎮','🚀','⚡','🔥','👾','🤖');

  const BOT_NICKS = new Array(
    'Гроссмейстер','SudokuKing','Числолюб','Логик','Пифагор','Мозг','Шахматист',
    'Minerva','Стратег','Аналитик','Хитрый','МастерМинов','FlagMaster','Детектив',
    'Пазл','Проводник','Хранитель','Пешка','Ферзь','Слон','Конь','Ладья',
    'Рыцарь','Мыслитель','Тактик','Знаток','Эрудит','Считающий','Быстрый','Тихий'
  );

  /* ============================================================
     DOM
     ============================================================ */
  const body          = document.body;
  const menuScreen    = document.getElementById('menu-screen');
  const dailyScreen   = document.getElementById('daily-screen');
  const tourScreen    = document.getElementById('tournament-screen');
  const profileScreen = document.getElementById('profile-screen');
  const screens = {
    sudoku:      document.getElementById('sudoku-screen'),
    minesweeper: document.getElementById('minesweeper-screen'),
    chess:       document.getElementById('chess-screen')
  };

  /* ============================================================
     БЕЗОПАСНОЕ ХРАНИЛИЩЕ
     ============================================================ */
  function safeJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function safeJSONSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  /* ============================================================
     SEEDED PRNG (mulberry32)
     ============================================================ */
  function makeRng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function dateSeedFor(d) {
    return Number(
      String(d.getFullYear()) +
      String(d.getMonth() + 1).padStart(2, '0') +
      String(d.getDate()).padStart(2, '0')
    );
  }
  function dateKeyFor(d) {
    return (
      String(d.getFullYear()) +
      String(d.getMonth() + 1).padStart(2, '0') +
      String(d.getDate()).padStart(2, '0')
    );
  }
  function dateSeed() { return dateSeedFor(new Date()); }
  function dateKey()  { return dateKeyFor(new Date()); }

  /* ============================================================
     ТЕМЫ (6 фонов + 6 акцентов в отдельном окне)
     ============================================================ */
  const themeState = { background: 'dark', accent: 'blue' };

  function applyTheme(bg, accent) {
    if (!BACKGROUNDS.includes(bg)) bg = 'dark';
    if (!ACCENTS[accent]) accent = 'blue';

    themeState.background = bg;
    themeState.accent = accent;

    const palette = ACCENTS[accent];
    body.setAttribute('data-theme', bg);
    body.style.setProperty('--primary', palette.color);
    body.style.setProperty('--accent', palette.accent);

    document.querySelectorAll('#bg-dots .color-dot').forEach(dot => {
      dot.classList.toggle('active', dot.dataset.bg === bg);
    });
    document.querySelectorAll('#accent-dots .color-dot').forEach(dot => {
      dot.classList.toggle('active', dot.dataset.accent === accent);
    });

    safeJSONSet(KEYS.theme, themeState);
  }

  function loadTheme() {
    const saved = safeJSON(KEYS.theme, null);
    if (saved && saved.background && saved.accent) {
      applyTheme(saved.background, saved.accent);
    } else {
      applyTheme('dark', 'blue');
    }
  }

  /* ============================================================
     ЭКОНОМИКА, РЕЙТИНГ И ПРОФИЛЬ
     ============================================================ */
  const economy = { coins: 0, wins: 0, totalWins: 0 };

  function loadEconomy() {
    const data = safeJSON(KEYS.economy, null);
    if (data) {
      economy.coins     = data.coins || 0;
      economy.wins      = data.wins || 0;
      economy.totalWins = data.totalWins || 0;
    }
  }
  function saveEconomy() {
    safeJSONSet(KEYS.economy, economy);
    updateCoinDisplay();
  }
  function addCoins(amount) {
    economy.coins += amount;
    saveEconomy();
  }
  function spendCoins(amount) {
    if (economy.coins < amount) return false;
    economy.coins -= amount;
    saveEconomy();
    return true;
  }
  function updateCoinDisplay() {
    const elCoins = document.getElementById('coin-balance');
    if (elCoins) elCoins.textContent = economy.coins;
    const elWins = document.getElementById('wins-count');
    if (elWins) elWins.textContent = economy.wins;
    const elShopCoins = document.getElementById('shop-coin-balance');
    if (elShopCoins) elShopCoins.textContent = economy.coins;
  }

  const ratingState = { rating: RATING_START };

  function loadRating() {
    const data = safeJSON(KEYS.rating, null);
    ratingState.rating = (data && typeof data.rating === 'number')
      ? data.rating : RATING_START;
  }
  function saveRating() {
    safeJSONSet(KEYS.rating, { rating: ratingState.rating });
    updateRatingDisplay();
  }
  function getLeague(rating) {
    let league = LEAGUES.at(0);
    for (const l of LEAGUES) if (rating >= l.min) league = l;
    return league;
  }
  function updateRatingDisplay() {
    const r = ratingState.rating;
    const league = getLeague(r);
    const elVal = document.getElementById('rating-value');
    if (elVal) elVal.textContent = r;
    const elName = document.getElementById('league-name');
    if (elName) elName.textContent = league.name;
    const elIcon = document.getElementById('league-icon');
    if (elIcon) elIcon.textContent = league.icon;

    const pRating = document.getElementById('stat-rating');
    if (pRating) pRating.textContent = r;
    const pLeague = document.getElementById('stat-league');
    if (pLeague) pLeague.textContent = league.name;
    const pLeagueIcon = document.getElementById('profile-league-icon');
    if (pLeagueIcon) pLeagueIcon.textContent = league.icon;
    const pLeagueName = document.getElementById('profile-league-name');
    if (pLeagueName) pLeagueName.textContent = league.name;
    const pRating2 = document.getElementById('profile-rating');
    if (pRating2) pRating2.textContent = r + ' ⭐';
  }
  function addRating(delta) {
    const before = ratingState.rating;
    ratingState.rating = Math.max(0, before + delta);
    saveRating();
    const leagueBefore = getLeague(before).name;
    const leagueAfter = getLeague(ratingState.rating).name;
    if (delta > 0) {
      showToast(`+${delta} ⭐ рейтинга`);
      if (leagueBefore !== leagueAfter) {
        setTimeout(() => showToast(`🎉 Новая лига: ${leagueAfter}!`, 3000), 500);
      }
    } else if (delta < 0) {
      showToast(`${delta} ⭐ рейтинга`);
    }
  }

  const profile = {
    nick: 'Игрок',
    avatar: '🙂',
    winsByGame: { sudoku: 0, minesweeper: 0, chess: 0 },
    maxStreak: 0
  };

  function loadProfile() {
    const data = safeJSON(KEYS.profile, null);
    if (data) {
      profile.nick = data.nick || 'Игрок';
      profile.avatar = data.avatar || '🙂';
      profile.winsByGame = Object.assign({ sudoku: 0, minesweeper: 0, chess: 0 }, data.winsByGame || {});
      profile.maxStreak = data.maxStreak || 0;
    }
  }
  function saveProfile() {
    safeJSONSet(KEYS.profile, profile);
    renderProfile();
  }
  function renderProfile() {
    const avatarEl = document.getElementById('profile-avatar');
    if (avatarEl) avatarEl.textContent = profile.avatar;
    const nickEl = document.getElementById('profile-nick');
    if (nickEl) nickEl.textContent = profile.nick;
    const statSudoku = document.getElementById('stat-wins-sudoku');
    if (statSudoku) statSudoku.textContent = profile.winsByGame.sudoku || 0;
    const statMines = document.getElementById('stat-wins-minesweeper');
    if (statMines) statMines.textContent = profile.winsByGame.minesweeper || 0;
    const statChess = document.getElementById('stat-wins-chess');
    if (statChess) statChess.textContent = profile.winsByGame.chess || 0;
    const statWins = document.getElementById('stat-wins');
    if (statWins) statWins.textContent = economy.wins || 0;
    const statStreak = document.getElementById('stat-streak');
    if (statStreak) statStreak.textContent = profile.maxStreak || 0;
  }

  function renderAvatarGrid() {
    const grid = document.getElementById('avatar-grid');
    if (!grid) return;
    grid.innerHTML = '';
    AVATARS.forEach(a => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'avatar-option' + (a === profile.avatar ? ' active' : '');
      b.textContent = a;
      b.addEventListener('click', () => {
        profile.avatar = a;
        saveProfile();
        renderAvatarGrid();
        showToast('Аватар обновлён');
      });
      grid.appendChild(b);
    });
  }

  /* ============================================================
     НАГРАДЫ И БУСТЫ
     ============================================================ */
  function reportWin(game, difficulty) {
    const reward = (REWARDS[game] && REWARDS[game][difficulty]) || 10;
    economy.wins++;
    economy.totalWins++;
    economy.coins += reward;
    saveEconomy();
    showToast(`+${reward} 🪙 за победу`);

    if (profile.winsByGame && (game in profile.winsByGame)) {
      profile.winsByGame[game]++;
      saveProfile();
    }

    if (RATING_WIN[game] && RATING_WIN[game][difficulty]) {
      addRating(RATING_WIN[game][difficulty]);
    }

    if (economy.totalWins % STREAK_BONUS_EVERY === 0) {
      economy.coins += STREAK_BONUS_COINS;
      saveEconomy();
      const randomId = SHOP_ORDER.at(Math.floor(Math.random() * SHOP_ORDER.length));
      addBoost(randomId, 1);
      setTimeout(() => {
        showToast(`🏆 Бонус за ${STREAK_BONUS_EVERY} побед: +${STREAK_BONUS_COINS} 🪙 и ${SHOP[randomId].label}`, 3000);
      }, 400);
    }
  }

  function reportLoss(game) {
    if (RATING_WIN[game]) {
      addRating(RATING_LOSS);
    }
  }

  const boosts = { sudokuHint: 0, minesweeperScanner: 0 };

  function loadBoosts() {
    const data = safeJSON(KEYS.boosts, null);
    if (data) {
      Object.keys(boosts).forEach(k => {
        if (typeof data[k] === 'number') boosts[k] = data[k];
      });
    }
  }
  function saveBoosts() {
    safeJSONSet(KEYS.boosts, boosts);
    updateBoostDisplays();
  }
  function addBoost(id, count) {
    if (!(id in boosts)) return;
    boosts[id] += count;
    saveBoosts();
  }
  function consumeBoost(id) {
    if (!(id in boosts) || boosts[id] <= 0) return false;
    boosts[id]--;
    saveBoosts();
    return true;
  }
  function getBoost(id) { return boosts[id] || 0; }

  function updateBoostDisplays() {
    document.querySelectorAll('[data-boost-id]').forEach(node => {
      const id = node.dataset.boostId;
      const badge = node.querySelector('.boost-count');
      if (badge) badge.textContent = boosts[id] || 0;
      node.classList.toggle('boost-empty', (boosts[id] || 0) <= 0);
    });
    const shopModal = document.getElementById('shop-modal');
    if (shopModal && !shopModal.classList.contains('hidden')) buildShop();
  }

  /* ============================================================
     ЕЖЕДНЕВНЫЕ НАГРАДЫ И СТРИК
     ============================================================ */
  function getTodayStr() { return new Date().toDateString(); }
  function yesterdayStr() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.toDateString();
  }

  function loadDaily() {
    return safeJSON(KEYS.daily, { streak: 0, lastDate: null, lastReward: null, maxStreak: 0 });
  }
  function saveDaily(data) {
    safeJSONSet(KEYS.daily, data);
  }

  function checkDailyReward() {
    const data = loadDaily();
    const today = getTodayStr();

    if (data.lastDate === today) {
      updateStreakDisplay(data.streak || 0);
      return;
    }

    let streak = 1;
    if (data.lastDate === yesterdayStr()) streak = (data.streak || 0) + 1;

    const idx = Math.min(streak - 1, DAILY_COINS.length - 1);
    const coins = DAILY_COINS.at(idx);
    let boostId = null;
    if (Math.random() < DAILY_BOOST_CHANCE) {
      boostId = SHOP_ORDER.at(Math.floor(Math.random() * SHOP_ORDER.length));
    }

    const maxStreak = Math.max(data.maxStreak || 0, streak);
    saveDaily({ streak, lastDate: today, lastReward: { coins, boostId, date: today }, maxStreak });

    if (maxStreak > profile.maxStreak) {
      profile.maxStreak = maxStreak;
      saveProfile();
    }

    economy.coins += coins;
    saveEconomy();
    if (boostId) addBoost(boostId, 1);

    updateStreakDisplay(streak);
    showDailyModal(coins, boostId, streak);
  }

  function updateStreakDisplay(streak) {
    const el = document.getElementById('streak-count');
    if (el) el.textContent = streak;
    const fire = document.getElementById('streak-fire');
    if (fire) {
      fire.textContent = streak >= 7 ? '🔥🔥🔥' :
                         streak >= 3 ? '🔥🔥' : '🔥';
    }
    if (streak > profile.maxStreak) {
      profile.maxStreak = streak;
      saveProfile();
    }
  }

  function showDailyModal(coins, boostId, streak) {
    const modal = document.getElementById('daily-modal');
    if (!modal) return;
    modal.querySelector('.daily-coins').textContent = `+${coins} 🪙`;
    modal.querySelector('.daily-streak').textContent = `Серия: ${streak} дн.`;
    const boostEl = modal.querySelector('.daily-boost');
    if (boostId && SHOP[boostId]) {
      boostEl.textContent = `+ ${SHOP[boostId].label}`;
      boostEl.style.display = '';
    } else {
      boostEl.style.display = 'none';
    }
    modal.classList.remove('hidden');
  }
 /* ============================================================
     ЕЖЕДНЕВНОЕ ЗАДАНИЕ (ПРОШЕДШИЕ ДНИ + КАЛЕНДАРЬ)
     ============================================================ */
  function loadChallenge() {
    return safeJSON(KEYS.challenge, { completed: {} });
  }
  function saveChallenge(data) {
    safeJSONSet(KEYS.challenge, data);
  }
  function isChallengeCompleted(key) {
    const data = loadChallenge();
    return !!(data.completed && data.completed[key]);
  }
  function markChallengeCompleted(key) {
    const data = loadChallenge();
    if (!data.completed) data.completed = {};
    if (!data.completed[key]) {
      data.completed[key] = true;
      saveChallenge(data);
    }
    if (dailyScreen && dailyScreen.classList.contains('active')) {
      renderDailyScreen();
    }
    updateCompactChallengeCard();
  }

  function reportChallengeWin(key) {
    const already = isChallengeCompleted(key);
    markChallengeCompleted(key);
    if (!already) {
      addCoins(CHALLENGE_REWARD.coins);
      addRating(CHALLENGE_REWARD.rating);
      if (CHALLENGE_REWARD.boost) {
        const randomId = SHOP_ORDER.at(Math.floor(Math.random() * SHOP_ORDER.length));
        addBoost(randomId, 1);
        setTimeout(() => {
          showToast(`🎁 Бонус за задание: ${SHOP[randomId].label}`, 3000);
        }, 500);
      }
      showToast(`📅 Задание дня пройдено! +${CHALLENGE_REWARD.coins} 🪙, +${CHALLENGE_REWARD.rating} ⭐`, 3000);
    } else {
      showToast('📅 Задание дня выполнено');
    }
    checkChestsForMonth(new Date());
  }

  function updateCompactChallengeCard() {
    const desc = document.getElementById('dc-compact-desc');
    if (!desc) return;
    const done = isChallengeCompleted(dateKey());
    desc.textContent = done
      ? '✓ Сегодняшнее задание уже выполнено'
      : 'Судоку дня — общая для всех';
  }

  const dailyState = {
    viewYear: new Date().getFullYear(),
    viewMonth: new Date().getMonth(),
    selectedDate: null
  };

  const MONTH_NAMES = new Array('Январь','Февраль','Март','Апрель','Май','Июнь',
                                'Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь');

  function startOfDay(d) {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  }
  function todayStart() { return startOfDay(new Date()); }
  function isSameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
           a.getMonth() === b.getMonth() &&
           a.getDate() === b.getDate();
  }

  function openDailyScreen() {
    dailyState.viewYear = new Date().getFullYear();
    dailyState.viewMonth = new Date().getMonth();
    dailyState.selectedDate = new Date();
    renderDailyScreen();
  }

  function renderDailyScreen() {
    const label = document.getElementById('dc-month-label');
    if (label) {
      label.textContent = `${MONTH_NAMES.at(dailyState.viewMonth)} ${dailyState.viewYear}`;
    }

    const now = new Date();
    const isCurrentMonth =
      dailyState.viewYear === now.getFullYear() &&
      dailyState.viewMonth === now.getMonth();
    const nextBtn = document.getElementById('dc-next-month');
    if (nextBtn) nextBtn.disabled = isCurrentMonth;

    renderDailyCalendar();
    renderDailyProgress();
    renderDailyDetail();
  }

  function renderDailyCalendar() {
    const cal = document.getElementById('dc-calendar-full');
    if (!cal) return;
    cal.innerHTML = '';

    const year = dailyState.viewYear;
    const month = dailyState.viewMonth;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();
    const offset = (firstDay + 6) % 7;

    const today = todayStart();
    const data = loadChallenge();
    const completed = data.completed || {};

    for (let i = 0; i < offset; i++) {
      const e = document.createElement('div');
      e.className = 'dc-cal-day dc-empty';
      cal.appendChild(e);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const cellDate = new Date(year, month, day);
      const key = dateKeyFor(cellDate);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'dc-cal-day';
      cell.textContent = day;

      const isToday = isSameDay(cellDate, today);
      const isFuture = cellDate > today;
      const isDone = !!completed[key];

      if (isDone) cell.classList.add('dc-done');
      if (isToday) cell.classList.add('dc-today');
      if (isFuture) cell.classList.add('dc-future');
      else cell.classList.add('dc-past');

      if (dailyState.selectedDate && isSameDay(cellDate, dailyState.selectedDate)) {
        cell.classList.add('dc-selected');
      }

      if (!isFuture) {
        cell.addEventListener('click', () => {
          dailyState.selectedDate = cellDate;
          renderDailyCalendar();
          renderDailyDetail();
        });
      } else {
        cell.disabled = true;
      }

      cal.appendChild(cell);
    }
  }

  function renderDailyProgress() {
    const year = dailyState.viewYear;
    const month = dailyState.viewMonth;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const now = new Date();
    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
    const totalPossible = isCurrentMonth ? now.getDate() : daysInMonth;

    const data = loadChallenge();
    const completed = data.completed || {};

    let done = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const key = dateKeyFor(new Date(year, month, day));
      if (completed[key]) done++;
    }

    const countEl = document.getElementById('dc-progress-count');
    if (countEl) countEl.textContent = done;
    const totalEl = document.getElementById('dc-progress-total');
    if (totalEl) totalEl.textContent = totalPossible;

    const fill = document.getElementById('dc-progress-fill');
    if (fill) {
      const pct = totalPossible > 0
        ? Math.min(100, Math.round((done / totalPossible) * 100))
        : 0;
      fill.style.width = pct + '%';
    }

    document.querySelectorAll('.dc-chest').forEach(chest => {
      const threshold = Number(chest.dataset.chest);
      chest.classList.toggle('unlocked', done >= threshold);
    });
  }

  function checkChestsForMonth(dateObj) {
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const data = loadChallenge();
    const completed = data.completed || {};

    let done = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const key = dateKeyFor(new Date(year, month, day));
      if (completed[key]) done++;
    }

    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    const chests = safeJSON(KEYS.chests, {});
    if (!chests[monthKey]) chests[monthKey] = { c10: false, c20: false, c30: false };

    const thresholds = new Array(
      { key: 'c10', value: 10, coins: 100 },
      { key: 'c20', value: 20, coins: 200 },
      { key: 'c30', value: 30, coins: 300 }
    );

    let changed = false;
    thresholds.forEach(t => {
      if (done >= t.value && !chests[monthKey][t.key]) {
        chests[monthKey][t.key] = true;
        addCoins(t.coins);
        showToast(`🎁 Сундук за ${t.value} дней: +${t.coins} 🪙`, 3000);
        changed = true;
      }
    });
    if (changed) safeJSONSet(KEYS.chests, chests);
  }

  function renderDailyDetail() {
    const header = document.getElementById('dc-day-detail-header');
    const status = document.getElementById('dc-day-detail-status');
    const btn = document.getElementById('dc-day-detail-btn');

    if (!dailyState.selectedDate) {
      if (header) header.textContent = 'Выберите день';
      if (status) status.textContent = '';
      if (btn) btn.classList.add('hidden');
      return;
    }

    const d = dailyState.selectedDate;
    const key = dateKeyFor(d);
    const done = isChallengeCompleted(key);
    const today = todayStart();
    const isFuture = d > today;

    if (header) {
      header.textContent = `День: ${d.getDate()} ${MONTH_NAMES.at(d.getMonth())} ${d.getFullYear()}`;
    }
    if (status) {
      if (isFuture) status.textContent = 'Будущий день';
      else if (done) status.textContent = 'Пройдено ✓';
      else status.textContent = 'Не пройдено';
    }
    if (btn) {
      if (isFuture) {
        btn.classList.add('hidden');
      } else {
        btn.classList.remove('hidden');
        btn.textContent = done ? 'Продолжить' : 'Играть';
        btn.onclick = () => {
          startDailyChallengeForDate(d);
        };
      }
    }
  }

  function startDailyChallengeForDate(dateObj) {
    if (!window.Sudoku || !window.Sudoku.startChallenge) {
      showToast('Судоку не загружен');
      return;
    }
    const seed = dateSeedFor(dateObj);
    const key = dateKeyFor(dateObj);
    openGameScreen('sudoku');
    window.Sudoku.startChallenge({ seed, dateKey: key });
  }

  function bindDailyScreen() {
    const prevBtn = document.getElementById('dc-prev-month');
    const nextBtn = document.getElementById('dc-next-month');
    if (prevBtn) prevBtn.addEventListener('click', () => {
      dailyState.viewMonth--;
      if (dailyState.viewMonth < 0) { dailyState.viewMonth = 11; dailyState.viewYear--; }
      renderDailyScreen();
    });
    if (nextBtn) nextBtn.addEventListener('click', () => {
      const now = new Date();
      if (dailyState.viewYear === now.getFullYear() && dailyState.viewMonth === now.getMonth()) return;
      dailyState.viewMonth++;
      if (dailyState.viewMonth > 11) { dailyState.viewMonth = 0; dailyState.viewYear++; }
      renderDailyScreen();
    });
  }

  /* ============================================================
     ЭКРАН «ТУРНИР» (ЛИГИ И ТАБЛИЦА ЛИДЕРОВ)
     ============================================================ */
  const tournamentState = {
    selectedLeague: null,
    players: new Array(),
    loading: false,
    online: false
  };

  function openTournamentScreen() {
    const currentLeague = getLeague(ratingState.rating);
    tournamentState.selectedLeague = currentLeague;
    renderLeagueList();
    loadLeaderboard(currentLeague);
  }

  function renderLeagueList() {
    const list = document.getElementById('league-list');
    if (!list) return;
    list.innerHTML = '';
    const active = tournamentState.selectedLeague || getLeague(ratingState.rating);

    LEAGUES.forEach(l => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'league-chip' + (l.name === active.name ? ' active' : '');
      chip.innerHTML =
        `<span class="league-chip__icon">${l.icon}</span>` +
        `<span class="league-chip__name">${l.name}</span>` +
        `<span class="league-chip__min">${l.min}+</span>`;
      chip.addEventListener('click', () => {
        tournamentState.selectedLeague = l;
        renderLeagueList();
        loadLeaderboard(l);
      });
      list.appendChild(chip);
    });
  }

  function generateOfflineLeaderboard(league) {
    const daySeed = dateSeed();
    const leagueSeed = league.name.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const rng = makeRng(daySeed + leagueSeed * 31);

    const players = new Array();
    const count = 20;
    const myRating = ratingState.rating;
    const inThisLeague = getLeague(myRating).name === league.name;

    const minRating = league.min;
    const nextLeague = LEAGUES.find(l => l.min > league.min);
    const maxRating = nextLeague ? nextLeague.min - 1 : minRating + 400;

    const usedNicks = new Set();

    for (let i = 0; i < count; i++) {
      let nick;
      let guard = 0;
      do {
        nick = BOT_NICKS.at(Math.floor(rng() * BOT_NICKS.length));
        guard++;
      } while (usedNicks.has(nick) && guard < 20);
      usedNicks.add(nick);

      const rating = minRating + Math.floor(rng() * (maxRating - minRating));
      players.push({
        id: 'bot-' + i,
        nick: nick,
        avatar: AVATARS.at(Math.floor(rng() * AVATARS.length)),
        rating: rating,
        wins: Math.floor(rng() * 200) + 10,
        streak: Math.floor(rng() * 15),
        isMe: false
      });
    }

    if (inThisLeague) {
      players.push({
        id: 'me',
        nick: profile.nick,
        avatar: profile.avatar,
        rating: myRating,
        wins: economy.wins,
        streak: loadDaily().streak || 0,
        isMe: true
      });
    }

    players.sort((a, b) => b.rating - a.rating);
    return players;
  }
  async function fetchSupabaseLeaderboard(league) {
    if (!SUPABASE_ENABLED) return null;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

    try {
      const nextLeague = LEAGUES.find(l => l.min > league.min);
      const maxRating = nextLeague ? nextLeague.min - 1 : league.min + 1000;

      const url = `${SUPABASE_CONFIG.url}/rest/v1/profiles?select=id,nick,avatar,rating,wins,streak&rating=gte.${league.min}&rating=lte.${maxRating}&order=rating.desc&limit=25`;
      const res = await fetch(url, {
        headers: {
          'apikey': SUPABASE_CONFIG.anonKey,
          'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`
        }
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!Array.isArray(data)) return null;
      return data.map(p => ({
        id: p.id,
        nick: p.nick || 'Игрок',
        avatar: p.avatar || '🙂',
        rating: p.rating || 1000,
        wins: p.wins || 0,
        streak: p.streak || 0,
        isMe: false
      }));
    } catch (e) {
      return null;
    }
  }

  async function loadLeaderboard(league) {
    const badge = document.getElementById('tournament-mode');
    const leagueTitle = document.getElementById('leaderboard-league');
    if (leagueTitle) leagueTitle.textContent = league.name;

    if (badge) {
      badge.textContent = SUPABASE_ENABLED ? 'Проверка...' : 'Офлайн';
      badge.classList.remove('online');
    }

    tournamentState.loading = true;
    renderLeaderboard(new Array());

    let onlinePlayers = null;
    if (SUPABASE_ENABLED) {
      onlinePlayers = await fetchSupabaseLeaderboard(league);
    }

    if (onlinePlayers && onlinePlayers.length > 0) {
      tournamentState.online = true;
      tournamentState.players = onlinePlayers;
      if (badge) {
        badge.textContent = 'Онлайн';
        badge.classList.add('online');
      }
    } else {
      tournamentState.online = false;
      tournamentState.players = generateOfflineLeaderboard(league);
      if (badge) {
        badge.textContent = 'Офлайн';
        badge.classList.remove('online');
      }
    }

    tournamentState.loading = false;
    renderLeaderboard(tournamentState.players);
  }

  function renderLeaderboard(players) {
    const board = document.getElementById('leaderboard');
    if (!board) return;
    board.innerHTML = '';

    if (!players || players.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'lb-row';
      empty.style.cursor = 'default';
      empty.style.justifyContent = 'center';
      empty.style.color = 'var(--text-muted)';
      empty.textContent = 'Загрузка...';
      board.appendChild(empty);
      return;
    }

    players.forEach((p, idx) => {
      const row = document.createElement('div');
      row.className = 'lb-row' + (p.isMe ? ' is-me' : '');
      row.innerHTML =
        `<span class="lb-rank">${idx + 1}</span>` +
        `<span class="lb-avatar">${p.avatar}</span>` +
        `<span class="lb-nick">${p.nick}${p.isMe ? ' (вы)' : ''}</span>` +
        `<span class="lb-rating">${p.rating}</span>`;
      row.addEventListener('click', () => openPlayerModal(p));
      board.appendChild(row);
    });
  }

  function openPlayerModal(p) {
    const modal = document.getElementById('player-modal');
    if (!modal) return;
    const bodyEl = document.getElementById('player-modal-body');
    const league = getLeague(p.rating);

    bodyEl.innerHTML =
      `<div class="pm-avatar">${p.avatar}</div>` +
      `<div class="pm-nick">${p.nick}${p.isMe ? ' (вы)' : ''}</div>` +
      `<div class="pm-league">` +
        `<span>${league.icon}</span>` +
        `<span>${league.name}</span>` +
      `</div>` +
      `<div class="pm-stats">` +
        `<div class="pm-stat">` +
          `<div class="pm-stat__label">Очки</div>` +
          `<div class="pm-stat__value">${p.rating}</div>` +
        `</div>` +
        `<div class="pm-stat">` +
          `<div class="pm-stat__label">Побед</div>` +
          `<div class="pm-stat__value">${p.wins}</div>` +
        `</div>` +
        `<div class="pm-stat">` +
          `<div class="pm-stat__label">Серия</div>` +
          `<div class="pm-stat__value">${p.streak}🔥</div>` +
        `</div>` +
      `</div>`;

    modal.classList.remove('hidden');
  }

  function closePlayerModal() {
    const modal = document.getElementById('player-modal');
    if (modal) modal.classList.add('hidden');
  }

  /* ============================================================
     ЭКРАН «ПРОФИЛЬ», ОБЛАЧНАЯ СИНХРОНИЗАЦИЯ И АВТОРИЗАЦИЯ
     ============================================================ */
  const authState = { user: null, token: null, id: null };

  async function syncProfileToCloud() {
    if (!SUPABASE_ENABLED || !authState.token || !authState.id) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    try {
      await fetch(`${SUPABASE_CONFIG.url}/rest/v1/profiles`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_CONFIG.anonKey,
          'Authorization': `Bearer ${authState.token}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify({
          id: authState.id,
          nick: profile.nick,
          avatar: profile.avatar,
          rating: ratingState.rating,
          wins: economy.wins,
          streak: loadDaily().streak || 0,
          updated_at: new Date().toISOString()
        })
      });
    } catch (e) {}
  }

  function openProfileScreen() {
    renderProfile();
    renderAvatarGrid();
    updateAuthUI();
  }

  function bindProfileScreen() {
    const editBtn = document.getElementById('profile-edit-btn');
    const avatarPicker = document.getElementById('avatar-picker');
    const nickEditor = document.getElementById('nick-editor');
    if (editBtn) {
      editBtn.addEventListener('click', () => {
        const isHidden = avatarPicker.classList.contains('hidden');
        if (isHidden) {
          avatarPicker.classList.remove('hidden');
          nickEditor.classList.remove('hidden');
          const input = document.getElementById('nick-input');
          if (input) input.value = profile.nick;
        } else {
          avatarPicker.classList.add('hidden');
          nickEditor.classList.add('hidden');
        }
      });
    }

    const saveNickBtn = document.getElementById('nick-save-btn');
    if (saveNickBtn) {
      saveNickBtn.addEventListener('click', () => {
        const input = document.getElementById('nick-input');
        const val = (input.value || '').trim();
        if (!val) { showToast('Введите ник'); return; }
        profile.nick = val.slice(0, 20);
        saveProfile();
        syncProfileToCloud();
        showToast('Ник сохранён');
      });
    }

    const loginBtn = document.getElementById('auth-login-btn');
    const registerBtn = document.getElementById('auth-register-btn');
    const googleBtn = document.getElementById('auth-google-btn');
    const logoutBtn = document.getElementById('auth-logout-btn');

    if (loginBtn) loginBtn.addEventListener('click', () => authSignIn());
    if (registerBtn) registerBtn.addEventListener('click', () => authSignUp());
    if (googleBtn) googleBtn.addEventListener('click', () => authSignInWithGoogle());
    if (logoutBtn) logoutBtn.addEventListener('click', () => authSignOut());
  }

  function setAuthHint(text, type) {
    const el = document.getElementById('auth-hint');
    if (!el) return;
    el.textContent = text || '';
    el.classList.remove('error', 'success');
    if (type === 'error') el.classList.add('error');
    if (type === 'success') el.classList.add('success');
  }

  function updateAuthUI() {
    const status = document.getElementById('account-status');
    const form = document.getElementById('auth-form');
    const logged = document.getElementById('auth-logged');
    const loggedEmail = document.getElementById('auth-logged-email');

    if (authState.user) {
      if (status) status.textContent = 'Аккаунт привязан к облаку ☁️';
      if (form) form.classList.add('hidden');
      if (logged) logged.classList.remove('hidden');
      if (loggedEmail) loggedEmail.textContent = authState.user.email || '';
    } else {
      if (status) status.textContent = 'Войдите, чтобы попасть в общий рейтинг';
      if (form) form.classList.remove('hidden');
      if (logged) logged.classList.add('hidden');
    }
  }

  async function authSignUp() {
    const emailEl = document.getElementById('auth-email');
    const passEl = document.getElementById('auth-password');
    const email = (emailEl && emailEl.value || '').trim();
    const password = (passEl && passEl.value || '').trim();

    if (!email || !password) {
      setAuthHint('Введите email и пароль', 'error');
      return;
    }
    if (password.length < 6) {
      setAuthHint('Пароль должен быть не короче 6 символов', 'error');
      return;
    }
    setAuthHint('Регистрация...');
    try {
      const res = await fetch(`${SUPABASE_CONFIG.url}/auth/v1/signup`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_CONFIG.anonKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthHint(data.error_description || data.msg || 'Ошибка регистрации', 'error');
        return;
      }
      authState.user = { email };
      authState.token = data.access_token || null;
      authState.id = (data.user && data.user.id) || null;
      saveLocalAuth(authState);
      await syncProfileToCloud();
      setAuthHint('Регистрация успешна!', 'success');
      updateAuthUI();
    } catch (e) {
      setAuthHint('Ошибка: ' + (e && e.message ? e.message : 'нет сети'), 'error');
    }
  }

  async function authSignIn() {
    const emailEl = document.getElementById('auth-email');
    const passEl = document.getElementById('auth-password');
    const email = (emailEl && emailEl.value || '').trim();
    const password = (passEl && passEl.value || '').trim();

    if (!email || !password) {
      setAuthHint('Введите email и пароль', 'error');
      return;
    }
    setAuthHint('Вход...');
    try {
      const res = await fetch(`${SUPABASE_CONFIG.url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          'apikey': SUPABASE_CONFIG.anonKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthHint(data.error_description || data.msg || 'Неверный email или пароль', 'error');
        return;
      }
      authState.user = { email };
      authState.token = data.access_token || null;
      authState.id = (data.user && data.user.id) || null;
      saveLocalAuth(authState);
      await syncProfileToCloud();
      setAuthHint('Вход выполнен!', 'success');
      updateAuthUI();
    } catch (e) {
      setAuthHint('Ошибка: ' + (e && e.message ? e.message : 'нет сети'), 'error');
    }
  }

  async function authSignInWithGoogle() {
    if (window.location.protocol === 'file:') {
      setAuthHint('Вход через Google работает только в веб-версии (https). Используйте вход по Email и паролю!', 'error');
      return;
    }
    const redirect = encodeURIComponent(window.location.origin + window.location.pathname);
    const url = `${SUPABASE_CONFIG.url}/auth/v1/authorize?provider=google&redirect_to=${redirect}`;
    window.location.href = url;
  }
  function authSignOut() {
    authState.user = null;
    authState.token = null;
    authState.id = null;
    clearLocalAuth();
    setAuthHint('');
    updateAuthUI();
    showToast('Вы вышли из аккаунта');
  }

  function saveLocalAuth(obj) {
    safeJSONSet('mini-games:auth:v1', obj);
  }
  function loadLocalAuth() {
    const data = safeJSON('mini-games:auth:v1', null);
    if (data && data.user) {
      authState.user = data.user;
      authState.token = data.token || null;
      authState.id = data.id || null;
    }
  }
  function clearLocalAuth() {
    try { localStorage.removeItem('mini-games:auth:v1'); } catch (e) {}
  }

  /* ============================================================
     МАГАЗИН, МОДАЛКИ, ТОСТ, НАВИГАЦИЯ
     ============================================================ */
  function buildShop() {
    const modal = document.getElementById('shop-modal');
    if (!modal) return;
    const list = modal.querySelector('.shop-list');
    list.innerHTML = '';
    SHOP_ORDER.forEach(id => {
      const item = SHOP[id];
      if (!item) return;
      const row = document.createElement('div');
      row.className = 'shop-item';
      const info = document.createElement('div');
      info.className = 'shop-item__info';
      info.innerHTML =
        `<div class="shop-item__title">${item.label}</div>` +
        `<div class="shop-item__desc">${item.desc}</div>`;
      const right = document.createElement('div');
      right.className = 'shop-item__right';
      const owned = document.createElement('div');
      owned.className = 'shop-item__owned';
      owned.textContent = `У вас: ${boosts[item.id] || 0}`;
      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'shop-buy-btn';
      buyBtn.textContent = `${item.price} 🪙`;
      buyBtn.addEventListener('click', () => {
        if (spendCoins(item.price)) {
          addBoost(item.id, 1);
          owned.textContent = `У вас: ${boosts[item.id] || 0}`;
          showToast(`Куплено: ${item.label}`);
        } else {
          showToast('Недостаточно монет!');
        }
      });
      right.append(owned, buyBtn);
      row.append(info, right);
      list.appendChild(row);
    });
    const shopCoins = document.getElementById('shop-coin-balance');
    if (shopCoins) shopCoins.textContent = economy.coins;
  }

  function openShop() {
    const modal = document.getElementById('shop-modal');
    if (!modal) return;
    buildShop();
    modal.classList.remove('hidden');
  }
  function closeShop() {
    const modal = document.getElementById('shop-modal');
    if (modal) modal.classList.add('hidden');
  }

  function bindModals() {
    const shopModal = document.getElementById('shop-modal');
    if (shopModal) {
      shopModal.addEventListener('click', (e) => {
        if (e.target === shopModal || e.target.matches('[data-close-shop]')) closeShop();
      });
    }
    const dailyModal = document.getElementById('daily-modal');
    if (dailyModal) {
      dailyModal.addEventListener('click', (e) => {
        if (e.target === dailyModal || e.target.matches('[data-close-daily]')) {
          dailyModal.classList.add('hidden');
        }
      });
    }
    const playerModal = document.getElementById('player-modal');
    if (playerModal) {
      playerModal.addEventListener('click', (e) => {
        if (e.target === playerModal || e.target.matches('[data-close-player]')) {
          closePlayerModal();
        }
      });
    }
  }

  let toastTimer = null;
  function showToast(text, duration = 2200) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = text;
    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), duration);
  }

  function hideAllScreens() {
    menuScreen.classList.remove('active');
    dailyScreen.classList.remove('active');
    tourScreen.classList.remove('active');
    profileScreen.classList.remove('active');
    Object.values(screens).forEach(s => s.classList.remove('active'));
  }

  function setTabActive(tab) {
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
  }

  function showTab(tab) {
    hideAllScreens();
    body.classList.remove('in-game');
    setTabActive(tab);

    if (tab === 'menu') {
      menuScreen.classList.add('active');
      updateCoinDisplay();
      updateRatingDisplay();
      syncProfileToCloud();
      updateCompactChallengeCard();
    } else if (tab === 'daily') {
      dailyScreen.classList.add('active');
      openDailyScreen();
    } else if (tab === 'tournament') {
      tourScreen.classList.add('active');
      openTournamentScreen();
    } else if (tab === 'profile') {
      profileScreen.classList.add('active');
      openProfileScreen();
    }
  }

  function openGameScreen(game) {
    hideAllScreens();
    body.classList.add('in-game');
    const scr = screens[game];
    if (scr) scr.classList.add('active');
    setTabActive('menu');
  }

  const GAME_STARTERS = {
    sudoku:      () => { openGameScreen('sudoku');      if (window.Sudoku) window.Sudoku.init(); },
    minesweeper: () => { openGameScreen('minesweeper'); if (window.Minesweeper) window.Minesweeper.init(); },
    chess:       () => { openGameScreen('chess');       if (window.Chess) window.Chess.init(); }
  };

  function bindMenu() {
    const themeModal = document.getElementById('theme-modal');
    const themeOpenBtn = document.getElementById('theme-modal-open');
    if (themeOpenBtn && themeModal) {
      themeOpenBtn.addEventListener('click', () => themeModal.classList.remove('hidden'));
      themeModal.addEventListener('click', (e) => {
        if (e.target === themeModal || e.target.matches('[data-close-theme]')) {
          themeModal.classList.add('hidden');
        }
      });
    }

    document.querySelectorAll('#bg-dots .color-dot').forEach(dot => {
      dot.addEventListener('click', () => applyTheme(dot.dataset.bg, themeState.accent));
    });

    document.querySelectorAll('#accent-dots .color-dot').forEach(dot => {
      dot.addEventListener('click', () => applyTheme(themeState.background, dot.dataset.accent));
    });

    const shopOpen = document.getElementById('shop-open');
    if (shopOpen) shopOpen.addEventListener('click', openShop);

    const leagueChip = document.getElementById('league-chip');
    if (leagueChip) leagueChip.addEventListener('click', () => showTab('tournament'));

    const dcOpen = document.getElementById('dc-open-btn');
    if (dcOpen) dcOpen.addEventListener('click', () => showTab('daily'));

    document.querySelectorAll('.game-card').forEach(card => {
      card.addEventListener('click', () => {
        const starter = GAME_STARTERS[card.dataset.game];
        if (starter) starter();
      });
    });

    document.querySelectorAll('[data-back]').forEach(btn => {
      btn.addEventListener('click', () => showTab('menu'));
    });

    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => showTab(btn.dataset.tab));
    });
  }

  window.MiniGames = {
    applyTheme,
    getTheme: () => ({ ...themeState }),
    reportWin,
    reportLoss,
    addCoins,
    spendCoins,
    getCoins: () => economy.coins,
    addRating,
    getRating: () => ratingState.rating,
    getLeague: () => getLeague(ratingState.rating),
    getBoost,
    addBoost,
    consumeBoost,
    reportChallengeWin,
    isChallengeCompleted,
    getDateSeed: dateSeed,
    getDateKey: dateKey,
    makeRng,
    showToast,
    showTab,
    showMenu: () => showTab('menu')
  };

  loadEconomy();
  loadBoosts();
  loadRating();
  loadProfile();
  loadLocalAuth();
  loadTheme();
  bindMenu();
  bindModals();
  bindDailyScreen();
  bindProfileScreen();

  updateCoinDisplay();
  updateRatingDisplay();
  updateBoostDisplays();
  updateCompactChallengeCard();
  renderProfile();

  showTab('menu');
  checkDailyReward();
})();
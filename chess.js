/* ============================================================
   ШАХМАТЫ ПРОТИВ БОТА — полностью автономный модуль (v5)
   Контейнер: #chess-root внутри #chess-screen
   Новое: запись истории партии, офлайн-анализ (Game Review)
   ============================================================ */

(function () {
  'use strict';

  /* ============================================================
     КОНСТАНТЫ И ПРЕДСТАВЛЕНИЕ ДОСКИ
     ============================================================ */

  const WHITE = 'w';
  const BLACK = 'b';

  const PIECE_UNICODE = {
    'K': '♔', 'Q': '♕', 'R': '♖', 'B': '♗', 'N': '♘', 'P': '♙',
    'k': '♚', 'q': '♛', 'r': '♜', 'b': '♝', 'n': '♞', 'p': '♟'
  };

  const PIECE_VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

  const PST = {
    P: [
      [ 0,  0,  0,  0,  0,  0,  0,  0],
      [50, 50, 50, 50, 50, 50, 50, 50],
      [10, 10, 20, 30, 30, 20, 10, 10],
      [ 5,  5, 10, 25, 25, 10,  5,  5],
      [ 0,  0,  0, 20, 20,  0,  0,  0],
      [ 5, -5,-10,  0,  0,-10, -5,  5],
      [ 5, 10, 10,-20,-20, 10, 10,  5],
      [ 0,  0,  0,  0,  0,  0,  0,  0]
    ],
    N: [
      [-50,-40,-30,-30,-30,-30,-40,-50],
      [-40,-20,  0,  0,  0,  0,-20,-40],
      [-30,  0, 10, 15, 15, 10,  0,-30],
      [-30,  5, 15, 20, 20, 15,  5,-30],
      [-30,  0, 15, 20, 20, 15,  0,-30],
      [-30,  5, 10, 15, 15, 10,  5,-30],
      [-40,-20,  0,  5,  5,  0,-20,-40],
      [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    B: [
      [-20,-10,-10,-10,-10,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5, 10, 10,  5,  0,-10],
      [-10,  5,  5, 10, 10,  5,  5,-10],
      [-10,  0, 10, 10, 10, 10,  0,-10],
      [-10, 10, 10, 10, 10, 10, 10,-10],
      [-10,  5,  0,  0,  0,  0,  5,-10],
      [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    R: [
      [ 0,  0,  0,  0,  0,  0,  0,  0],
      [ 5, 10, 10, 10, 10, 10, 10,  5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [-5,  0,  0,  0,  0,  0,  0, -5],
      [ 0,  0,  0,  5,  5,  0,  0,  0]
    ],
    Q: [
      [-20,-10,-10, -5, -5,-10,-10,-20],
      [-10,  0,  0,  0,  0,  0,  0,-10],
      [-10,  0,  5,  5,  5,  5,  0,-10],
      [ -5,  0,  5,  5,  5,  5,  0, -5],
      [  0,  0,  5,  5,  5,  5,  0, -5],
      [-10,  5,  5,  5,  5,  5,  0,-10],
      [-10,  0,  5,  0,  0,  0,  0,-10],
      [-20,-10,-10, -5, -5,-10,-10,-20]
    ],
    K: [
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-20,-30,-30,-40,-40,-30,-30,-20],
      [-10,-20,-20,-20,-20,-20,-20,-10],
      [ 20, 20,  0,  0,  0,  0, 20, 20],
      [ 20, 30, 10,  0,  0, 10, 30, 20]
    ]
  };

  /* ============================================================
     ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ДОСКИ
     ============================================================ */

  function idx(r, c) { return r * 8 + c; }
  function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function colorOf(p) { return p === p.toUpperCase() ? WHITE : BLACK; }
  function opp(color) { return color === WHITE ? BLACK : WHITE; }

  // Преобразование координат в шахматную нотацию (e2-e4)
  function squareName(r, c) {
    const files = 'abcdefgh';
    const rank = 8 - r;
    return files[c] + rank;
  }
  function moveToUci(move) {
    let s = squareName(move.from.r, move.from.c) + '-' + squareName(move.to.r, move.to.c);
    if (move.promotion) s += '=' + move.promotion;
    return s;
  }

  function initialBoard() {
    const b = Array(64).fill(null);
    const back = ['r','n','b','q','k','b','n','r'];
    for (let c = 0; c < 8; c++) {
      b[idx(0, c)] = back[c];
      b[idx(1, c)] = 'p';
      b[idx(6, c)] = 'P';
      b[idx(7, c)] = back[c].toUpperCase();
    }
    return b;
  }

  function createState() {
    return {
      board: initialBoard(),
      turn: WHITE,
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      enPassant: null,
      halfmove: 0,
      fullmove: 1
    };
  }

  function cloneState(s) {
    return {
      board: s.board.slice(),
      turn: s.turn,
      castling: { ...s.castling },
      enPassant: s.enPassant ? { ...s.enPassant } : null,
      halfmove: s.halfmove,
      fullmove: s.fullmove
    };
  }

  /* ============================================================
     ГЕНЕРАЦИЯ ХОДОВ
     ============================================================ */

  function isSquareAttacked(board, r, c, byColor) {
    const pawnDir = byColor === WHITE ? 1 : -1;
    const pr = r + pawnDir;
    for (const dc of [-1, 1]) {
      const pc = c + dc;
      if (inBounds(pr, pc)) {
        const p = board[idx(pr, pc)];
        if (p && p === (byColor === WHITE ? 'P' : 'p')) return true;
      }
    }
    for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc)) {
        const p = board[idx(nr, nc)];
        if (p && p === (byColor === WHITE ? 'N' : 'n')) return true;
      }
    }
    for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[idx(nr, nc)];
        if (p) {
          const col = colorOf(p);
          if (col === byColor && (p.toUpperCase() === 'B' || p.toUpperCase() === 'Q')) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[idx(nr, nc)];
        if (p) {
          const col = colorOf(p);
          if (col === byColor && (p.toUpperCase() === 'R' || p.toUpperCase() === 'Q')) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }
    for (const [dr, dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc)) {
        const p = board[idx(nr, nc)];
        if (p && p === (byColor === WHITE ? 'K' : 'k')) return true;
      }
    }
    return false;
  }

  function findKing(board, color) {
    const target = color === WHITE ? 'K' : 'k';
    for (let i = 0; i < 64; i++) if (board[i] === target) return { r: Math.floor(i / 8), c: i % 8 };
    return null;
  }

  function inCheck(state, color) {
    const k = findKing(state.board, color);
    if (!k) return false;
    return isSquareAttacked(state.board, k.r, k.c, opp(color));
  }

  function generatePseudoMoves(state, color) {
    const moves = [];
    const b = state.board;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[idx(r, c)];
        if (!p || colorOf(p) !== color) continue;
        const type = p.toUpperCase();

        if (type === 'P') {
          const dir = color === WHITE ? -1 : 1;
          const startRow = color === WHITE ? 6 : 1;
          const promoRow = color === WHITE ? 0 : 7;

          const r1 = r + dir;
          if (inBounds(r1, c) && !b[idx(r1, c)]) {
            if (r1 === promoRow) {
              for (const pr of ['Q','R','B','N'])
                moves.push({ from:{r,c}, to:{r:r1,c}, piece:p, capture:null, promotion:pr });
            } else {
              moves.push({ from:{r,c}, to:{r:r1,c}, piece:p, capture:null });
            }
            const r2 = r + 2 * dir;
            if (r === startRow && inBounds(r2, c) && !b[idx(r2, c)]) {
              moves.push({ from:{r,c}, to:{r:r2,c}, piece:p, capture:null, doublePush:true });
            }
          }
          for (const dc of [-1, 1]) {
            const nr = r + dir, nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const target = b[idx(nr, nc)];
            if (target && colorOf(target) !== color) {
              if (nr === promoRow) {
                for (const pr of ['Q','R','B','N'])
                  moves.push({ from:{r,c}, to:{r:nr,c:nc}, piece:p, capture:target, promotion:pr });
              } else {
                moves.push({ from:{r,c}, to:{r:nr,c:nc}, piece:p, capture:target });
              }
            } else if (!target && state.enPassant &&
                       state.enPassant.r === nr && state.enPassant.c === nc) {
              moves.push({ from:{r,c}, to:{r:nr,c:nc}, piece:p, capture: (color === WHITE ? 'p' : 'P'), isEnPassant:true });
            }
          }
        } else if (type === 'N') {
          for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
            const nr = r + dr, nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const target = b[idx(nr, nc)];
            if (!target || colorOf(target) !== color) {
              moves.push({ from:{r,c}, to:{r:nr,c:nc}, piece:p, capture:target || null });
            }
          }
        } else if (type === 'B' || type === 'R' || type === 'Q') {
          const dirs = [];
          if (type === 'B' || type === 'Q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
          if (type === 'R' || type === 'Q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
          for (const [dr, dc] of dirs) {
            let nr = r + dr, nc = c + dc;
            while (inBounds(nr, nc)) {
              const target = b[idx(nr, nc)];
              if (!target) {
                moves.push({ from:{r,c}, to:{r:nr,c:nc}, piece:p, capture:null });
              } else {
                if (colorOf(target) !== color) {
                  moves.push({ from:{r,c}, to:{r:nr,c:nc}, piece:p, capture:target });
                }
                break;
              }
              nr += dr; nc += dc;
            }
          }
        } else if (type === 'K') {
          for (const [dr, dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
            const nr = r + dr, nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const target = b[idx(nr, nc)];
            if (!target || colorOf(target) !== color) {
              moves.push({ from:{r,c}, to:{r:nr,c:nc}, piece:p, capture:target || null });
            }
          }
          const homeRow = color === WHITE ? 7 : 0;
          if (r === homeRow && c === 4) {
            const kSide = color === WHITE ? state.castling.wK : state.castling.bK;
            if (kSide && b[idx(homeRow, 7)] === (color === WHITE ? 'R' : 'r') &&
                !b[idx(homeRow, 5)] && !b[idx(homeRow, 6)] &&
                !isSquareAttacked(b, homeRow, 4, opp(color)) &&
                !isSquareAttacked(b, homeRow, 5, opp(color)) &&
                !isSquareAttacked(b, homeRow, 6, opp(color))) {
              moves.push({ from:{r,c}, to:{r:homeRow,c:6}, piece:p, capture:null, isCastle:'K' });
            }
            const qSide = color === WHITE ? state.castling.wQ : state.castling.bQ;
            if (qSide && b[idx(homeRow, 0)] === (color === WHITE ? 'R' : 'r') &&
                !b[idx(homeRow, 1)] && !b[idx(homeRow, 2)] && !b[idx(homeRow, 3)] &&
                !isSquareAttacked(b, homeRow, 4, opp(color)) &&
                !isSquareAttacked(b, homeRow, 3, opp(color)) &&
                !isSquareAttacked(b, homeRow, 2, opp(color))) {
              moves.push({ from:{r,c}, to:{r:homeRow,c:2}, piece:p, capture:null, isCastle:'Q' });
            }
          }
        }
      }
    }
    return moves;
  }

  function applyMove(state, move) {
    const s = cloneState(state);
    const b = s.board;
    const { from, to, piece } = move;
    const type = piece.toUpperCase();
    const color = colorOf(piece);

    if (move.isEnPassant) {
      const capR = color === WHITE ? to.r + 1 : to.r - 1;
      b[idx(capR, to.c)] = null;
    }

    b[idx(to.r, to.c)] = move.promotion
      ? (color === WHITE ? move.promotion : move.promotion.toLowerCase())
      : piece;
    b[idx(from.r, from.c)] = null;

    if (move.isCastle === 'K') {
      const row = from.r;
      b[idx(row, 5)] = b[idx(row, 7)];
      b[idx(row, 7)] = null;
    } else if (move.isCastle === 'Q') {
      const row = from.r;
      b[idx(row, 3)] = b[idx(row, 0)];
      b[idx(row, 0)] = null;
    }

    if (type === 'K') {
      if (color === WHITE) { s.castling.wK = false; s.castling.wQ = false; }
      else { s.castling.bK = false; s.castling.bQ = false; }
    }
    if (type === 'R') {
      if (color === WHITE && from.r === 7 && from.c === 0) s.castling.wQ = false;
      if (color === WHITE && from.r === 7 && from.c === 7) s.castling.wK = false;
      if (color === BLACK && from.r === 0 && from.c === 0) s.castling.bQ = false;
      if (color === BLACK && from.r === 0 && from.c === 7) s.castling.bK = false;
    }
    if (to.r === 7 && to.c === 0) s.castling.wQ = false;
    if (to.r === 7 && to.c === 7) s.castling.wK = false;
    if (to.r === 0 && to.c === 0) s.castling.bQ = false;
    if (to.r === 0 && to.c === 7) s.castling.bK = false;

    s.enPassant = move.doublePush ? { r: (from.r + to.r) / 2, c: from.c } : null;

    if (type === 'P' || move.capture) s.halfmove = 0;
    else s.halfmove++;
    if (s.turn === BLACK) s.fullmove++;
    s.turn = opp(s.turn);

    return s;
  }

  function generateLegalMoves(state, color) {
    const pseudo = generatePseudoMoves(state, color);
    const legal = [];
    for (const m of pseudo) {
      const next = applyMove(state, m);
      if (!inCheck(next, color)) legal.push(m);
    }
    return legal;
  }

  /* ============================================================
     ОЦЕНКА ПОЗИЦИИ
     ============================================================ */

  function evaluate(state, forWhite) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[idx(r, c)];
        if (!p) continue;
        const t = p.toUpperCase();
        const val = PIECE_VALUE[t];
        const pstRow = colorOf(p) === WHITE ? r : 7 - r;
        const pst = PST[t] ? PST[t][pstRow][c] : 0;
        const total = val + pst;
        score += colorOf(p) === WHITE ? total : -total;
      }
    }
    return forWhite ? score : -score;
  }

  /* ============================================================
     БОТ: МИНИМАКС / АЛЬФА-БЕТА
     ============================================================ */

  function orderMoves(moves) {
    return moves.slice().sort((a, b) => {
      const sa = (a.capture ? PIECE_VALUE[a.capture.toUpperCase()] : 0) -
                 (a.piece ? PIECE_VALUE[a.piece.toUpperCase()] / 10 : 0);
      const sb = (b.capture ? PIECE_VALUE[b.capture.toUpperCase()] : 0) -
                 (b.piece ? PIECE_VALUE[b.piece.toUpperCase()] / 10 : 0);
      return sb - sa;
    });
  }

  function minimax(state, depth, alpha, beta, maximizing, botColor) {
    if (depth === 0) return evaluate(state, botColor === WHITE);

    const moves = generateLegalMoves(state, state.turn);
    if (moves.length === 0) {
      if (inCheck(state, state.turn)) {
        return state.turn === botColor ? -100000 - depth : 100000 + depth;
      }
      return 0;
    }

    const ordered = orderMoves(moves);

    if (maximizing) {
      let best = -Infinity;
      for (const m of ordered) {
        const next = applyMove(state, m);
        const val = minimax(next, depth - 1, alpha, beta, false, botColor);
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of ordered) {
        const next = applyMove(state, m);
        const val = minimax(next, depth - 1, alpha, beta, true, botColor);
        if (val < best) best = val;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  function chooseBotMove(state, difficulty, botColor) {
    const moves = generateLegalMoves(state, botColor);
    if (moves.length === 0) return null;

    if (difficulty === 'easy') return moves[Math.floor(Math.random() * moves.length)];

    const depth = difficulty === 'medium' ? 2 : 3;
    const maximizing = botColor === WHITE;
    const ordered = orderMoves(moves);
    let bestMove = ordered[0];
    let bestVal = maximizing ? -Infinity : Infinity;
    let alpha = -Infinity, beta = Infinity;

    for (const m of ordered) {
      const next = applyMove(state, m);
      const val = minimax(next, depth - 1, alpha, beta, !maximizing, botColor);
      if (maximizing) {
        if (val > bestVal) { bestVal = val; bestMove = m; }
        if (bestVal > alpha) alpha = bestVal;
      } else {
        if (val < bestVal) { bestVal = val; bestMove = m; }
        if (bestVal < beta) beta = bestVal;
      }
    }
    return bestMove;
  }

  /* ============================================================
     АНАЛИЗ ПАРТИИ (Game Review)
     ============================================================ */

  // Категории по разнице оценок (в сантипешках: 100 = 1 пешка)
  // Оценка позиции — с точки зрения того, кто ходил (чем больше, тем лучше).
  const REVIEW_THRESHOLDS = {
    best:    15,
    good:    60,
    inacc:   150,
    mistake: 300
  };

  function classifyMove(diff) {
    if (diff <= REVIEW_THRESHOLDS.best)    return { key: 'best',    icon: '★',  label: 'Лучший ход', color: 'best' };
    if (diff <= REVIEW_THRESHOLDS.good)    return { key: 'good',    icon: '✓',  label: 'Хороший ход', color: 'good' };
    if (diff <= REVIEW_THRESHOLDS.inacc)   return { key: 'inacc',   icon: '?!', label: 'Неточность', color: 'inacc' };
    if (diff <= REVIEW_THRESHOLDS.mistake) return { key: 'mistake', icon: '?',  label: 'Ошибка',     color: 'mistake' };
    return { key: 'blunder', icon: '??', label: 'Зевок', color: 'blunder' };
  }

  function commentForCategory(category, madeMove, bestMove) {
    if (category.key === 'best') {
      return 'Отличный ход — движок не нашёл ничего лучше.';
    }
    if (category.key === 'good') {
      return 'Хороший ход, почти оптимальный.';
    }
    const bestStr = bestMove ? moveToUci(bestMove) : '';
    if (category.key === 'inacc') {
      return 'Неточность. Была более сильная идея.' + (bestStr ? ' Лучше: ' + bestStr : '');
    }
    if (category.key === 'mistake') {
      return 'Ошибка — потеря значительного преимущества.' + (bestStr ? ' Лучше: ' + bestStr : '');
    }
    return 'Зевок — критическая потеря материала или позиции.' + (bestStr ? ' Лучше: ' + bestStr : '');
  }

  // Найти лучший ход и его оценку для данного состояния
  // Возвращает { move, score } — score с точки зрения того, кто ходит
  function findBestMoveWithScore(state, depth) {
    const color = state.turn;
    const moves = generateLegalMoves(state, color);
    if (moves.length === 0) return { move: null, score: inCheck(state, color) ? -100000 : 0 };

    const maximizing = color === WHITE;
    const ordered = orderMoves(moves);
    let bestMove = ordered[0];
    let bestVal = maximizing ? -Infinity : Infinity;
    let alpha = -Infinity, beta = Infinity;

    for (const m of ordered) {
      const next = applyMove(state, m);
      // После хода очередь соперника, глубина уменьшена на 1
      const val = minimax(next, depth - 1, alpha, beta, !maximizing, color);
      if (maximizing) {
        if (val > bestVal) { bestVal = val; bestMove = m; }
        if (bestVal > alpha) alpha = bestVal;
      } else {
        if (val < bestVal) { bestVal = val; bestMove = m; }
        if (bestVal < beta) beta = bestVal;
      }
    }
    // bestVal рассчитан с точки зрения color (maximizing = true для белых)
    return { move: bestMove, score: bestVal };
  }

  // Оценка сделанного хода с точки зрения того, кто его делал
  function scorePlayedMove(stateBefore, move) {
    const color = stateBefore.turn;
    const next = applyMove(stateBefore, move);
    const maximizing = color === WHITE;
    // Оценка получившейся позиции с точки зрения color
    // (после хода очередь соперника, поэтому вызываем minimax с maximizing=false для соперника)
    const val = minimax(next, 1, -Infinity, Infinity, false, color);
    // val уже с точки зрения color (потому что бот = color)
    return val;
  }

  // Основная функция анализа всей партии
  function analyzeGame(history) {
    const results = [];
    for (let i = 0; i < history.length; i++) {
      const entry = history[i];
      const stateBefore = entry.stateBefore;
      const playedMove = entry.move;

      // Находим лучший ход с глубиной 2 (состояние до хода)
      const best = findBestMoveWithScore(stateBefore, 2);

      // Оцениваем реально сделанный ход (та же глубина)
      const playedScore = scorePlayedMove(stateBefore, playedMove);

      // Разница: насколько сделанный ход хуже лучшего
      const diff = Math.max(0, best.score - playedScore);
      const category = classifyMove(diff);
      const comment = commentForCategory(category, playedMove, best.move);

      results.push({
        index: i,
        stateBefore: stateBefore,
        stateAfter: entry.stateAfter,
        move: playedMove,
        turn: entry.turn,
        notation: entry.notation,
        bestMove: best.move,
        bestScore: best.score,
        playedScore: playedScore,
        diff: diff,
        category: category,
        comment: comment
      });
    }
    return results;
  }
  /* ============================================================
     СОСТОЯНИЕ ИГРЫ И UI
     ============================================================ */

  const root = document.getElementById('chess-root');
  if (!root) {
    console.warn('chess: не найден #chess-root');
    return;
  }

  const game = {
    state: createState(),
    playerColor: WHITE,
    difficulty: 'medium',
    selected: null,
    legalMoves: [],
    lastMove: null,
    captured: { w: [], b: [] },
    gameOver: false,
    resultText: '',
    thinking: false,
    history: [],              // массив записей ходов
    awaitingPromotion: null,
    // Анализ партии
    reviewMode: false,
    reviewData: [],           // массив результатов анализа
    reviewIndex: -1,          // текущий просматриваемый ход
    reviewBoard: null         // состояние доски на текущем шаге анализа
  };

  let el = {};

  function buildUI() {
    root.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'ch-wrap';

    /* --- Настройки --- */
    const settings = document.createElement('div');
    settings.className = 'ch-settings';

    const colorGroup = document.createElement('div');
    colorGroup.className = 'ch-group';
    colorGroup.innerHTML = '<span class="ch-group__label">Цвет:</span>';
    const colorBtns = document.createElement('div');
    colorBtns.className = 'ch-group__btns';
    const whiteBtn = document.createElement('button');
    whiteBtn.type = 'button';
    whiteBtn.className = 'ch-toggle active';
    whiteBtn.textContent = '♔ Белые';
    whiteBtn.dataset.color = 'w';
    const blackBtn = document.createElement('button');
    blackBtn.type = 'button';
    blackBtn.className = 'ch-toggle';
    blackBtn.textContent = '♚ Чёрные';
    blackBtn.dataset.color = 'b';
    colorBtns.append(whiteBtn, blackBtn);
    colorGroup.appendChild(colorBtns);

    const diffGroup = document.createElement('div');
    diffGroup.className = 'ch-group';
    diffGroup.innerHTML = '<span class="ch-group__label">Бот:</span>';
    const diffBtns = document.createElement('div');
    diffBtns.className = 'ch-group__btns';
    [['easy','Лёгкий'],['medium','Средний'],['hard','Сложный']].forEach(([key, label]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ch-toggle' + (key === 'medium' ? ' active' : '');
      b.textContent = label;
      b.dataset.diff = key;
      diffBtns.appendChild(b);
    });
    diffGroup.appendChild(diffBtns);
    settings.append(colorGroup, diffGroup);

    /* --- Статус --- */
    const status = document.createElement('div');
    status.className = 'ch-status';
    const statusText = document.createElement('span');
    statusText.className = 'ch-status__text';
    statusText.textContent = 'Ваш ход (белые)';
    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'ch-new-btn';
    newBtn.textContent = '⟳ Новая игра';
    newBtn.addEventListener('click', newGame);
    status.append(statusText, newBtn);

    /* --- Срубленные --- */
    const capturedRow = document.createElement('div');
    capturedRow.className = 'ch-captured';
    const capByPlayer = document.createElement('div');
    capByPlayer.className = 'ch-captured__side';
    const capByBot = document.createElement('div');
    capByBot.className = 'ch-captured__side';
    capturedRow.append(capByPlayer, capByBot);

    /* --- Доска --- */
    const boardWrap = document.createElement('div');
    boardWrap.className = 'ch-board-wrap';
    const board = document.createElement('div');
    board.className = 'ch-board';
    boardWrap.appendChild(board);

    /* --- Панель анализа (скрыта по умолчанию) --- */
    const analysisPanel = document.createElement('div');
    analysisPanel.className = 'ch-analysis-panel hidden';
    analysisPanel.innerHTML =
      '<div class="ch-analysis-header">' +
        '<span class="ch-analysis-header__title">🔍 Анализ партии</span>' +
        '<span class="ch-analysis-header__step"></span>' +
      '</div>' +
      '<div class="ch-evalbar">' +
        '<div class="ch-evalbar__white"></div>' +
        '<div class="ch-evalbar__mid"></div>' +
        '<span class="ch-evalbar__label ch-evalbar__label--w">Белые</span>' +
        '<span class="ch-evalbar__label ch-evalbar__label--b">Чёрные</span>' +
      '</div>' +
      '<div class="ch-analysis-card">' +
        '<div class="ch-analysis-card__top">' +
          '<span class="ch-analysis-move-num"></span>' +
          '<span class="ch-analysis-move"></span>' +
          '<span class="ch-analysis-badge"></span>' +
        '</div>' +
        '<div class="ch-analysis-card__comment-wrap">' +
          '<div class="ch-analysis-comment"></div>' +
          '<div class="ch-analysis-best"></div>' +
          '<div class="ch-analysis-score"></div>' +
        '</div>' +
      '</div>' +
      '<div class="ch-analysis-progress"></div>' +
      '<div class="ch-analysis-nav">' +
        '<button type="button" class="ch-nav-btn" data-nav="first">|<</button>' +
        '<button type="button" class="ch-nav-btn" data-nav="prev"><</button>' +
        '<button type="button" class="ch-nav-btn" data-nav="next">></button>' +
        '<button type="button" class="ch-nav-btn" data-nav="last">>|</button>' +
        '<button type="button" class="ch-nav-btn ch-nav-exit" data-nav="exit">Выйти</button>' +
      '</div>';

    /* --- Оверлей превращения пешки --- */
    const promoOverlay = document.createElement('div');
    promoOverlay.className = 'ch-overlay hidden';
    promoOverlay.innerHTML =
      '<div class="ch-promo-card">' +
        '<div class="ch-promo-title">Превращение пешки</div>' +
        '<div class="ch-promo-options"></div>' +
      '</div>';

    /* --- Оверлей результата --- */
    const resultOverlay = document.createElement('div');
    resultOverlay.className = 'ch-overlay hidden';
    resultOverlay.innerHTML =
      '<div class="ch-result-card">' +
        '<div class="ch-result-title"></div>' +
        '<div class="ch-result-actions">' +
          '<button type="button" class="ch-analysis-open-btn">🔍 Анализ партии</button>' +
          '<button type="button" class="ch-result-btn">Новая игра</button>' +
        '</div>' +
      '</div>';

    resultOverlay.querySelector('.ch-result-btn').addEventListener('click', newGame);
    resultOverlay.querySelector('.ch-analysis-open-btn').addEventListener('click', startAnalysis);

    wrap.append(settings, status, capturedRow, boardWrap, analysisPanel, promoOverlay, resultOverlay);
    root.appendChild(wrap);

    el = {
      wrap, settings, status, statusText, newBtn,
      capByPlayer, capByBot, board, boardWrap,
      promoOverlay, resultOverlay,
      analysisPanel,
      analysisHeaderStep: analysisPanel.querySelector('.ch-analysis-header__step'),
      analysisMoveNum: analysisPanel.querySelector('.ch-analysis-move-num'),
      analysisMove: analysisPanel.querySelector('.ch-analysis-move'),
      analysisBadge: analysisPanel.querySelector('.ch-analysis-badge'),
      analysisComment: analysisPanel.querySelector('.ch-analysis-comment'),
      analysisBest: analysisPanel.querySelector('.ch-analysis-best'),
      analysisScore: analysisPanel.querySelector('.ch-analysis-score'),
      analysisProgress: analysisPanel.querySelector('.ch-analysis-progress'),
      evalbarWhite: analysisPanel.querySelector('.ch-evalbar__white'),
      navButtons: analysisPanel.querySelectorAll('.ch-nav-btn'),
      colorBtns: colorBtns.querySelectorAll('.ch-toggle'),
      diffBtns: diffBtns.querySelectorAll('.ch-toggle'),
      analysisOpenBtn: resultOverlay.querySelector('.ch-analysis-open-btn')
    };

    // Навигация по анализу
    el.navButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const nav = btn.dataset.nav;
        if (nav === 'exit') exitAnalysis();
        else navigateReview(nav);
      });
    });

    // Обработчики переключателей
    el.colorBtns.forEach(b => b.addEventListener('click', () => {
      if (b.dataset.color === game.playerColor) return;
      game.playerColor = b.dataset.color;
      el.colorBtns.forEach(x => x.classList.toggle('active', x.dataset.color === game.playerColor));
      exitAnalysis(true);
      newGame();
    }));
    el.diffBtns.forEach(b => b.addEventListener('click', () => {
      game.difficulty = b.dataset.diff;
      el.diffBtns.forEach(x => x.classList.toggle('active', x.dataset.diff === game.difficulty));
    }));
  }

  /* ============================================================
     ОТРИСОВКА ДОСКИ
     ============================================================ */

  function computeCellSize() {
    const bodyEl = root.closest('.game-body');
    const pad = 24;
    const availW = (bodyEl ? bodyEl.clientWidth : window.innerWidth) - pad;
    // шапка + панель анализа ≈ 280px в режиме анализа
    const reserve = game.reviewMode ? 280 : 180;
    const availH = (bodyEl ? bodyEl.clientHeight : window.innerHeight) - reserve;
    const byW = Math.floor(availW / 8);
    const byH = Math.floor(availH / 8);
    return Math.max(32, Math.min(64, Math.min(byW, byH)));
  }

  function renderBoard() {
    const size = computeCellSize();
    el.board.style.setProperty('--ch-cell', size + 'px');
    el.board.innerHTML = '';

    const flip = game.playerColor === BLACK;

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flip ? 7 - vr : vr;
        const c = flip ? 7 - vc : vc;
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'ch-cell';
        if ((r + c) % 2 === 1) cell.classList.add('ch-dark');
        cell.dataset.r = r;
        cell.dataset.c = c;
        cell.addEventListener('click', () => onCellClick(r, c));
        el.board.appendChild(cell);
      }
    }
    paintBoard();
  }

  function cellEl(r, c) {
    for (const child of el.board.children) {
      if (Number(child.dataset.r) === r && Number(child.dataset.c) === c) return child;
    }
    return null;
  }

  function getActiveBoardState() {
    if (game.reviewMode) return game.reviewBoard;
    return game.state;
  }

  function paintBoard() {
    for (const child of el.board.children) {
      child.classList.remove(
        'ch-selected', 'ch-move', 'ch-capture', 'ch-last-from', 'ch-last-to', 'ch-check',
        'ch-best-from', 'ch-best-to'
      );
      child.textContent = '';
    }

    const activeState = getActiveBoardState();

    if (game.reviewMode) {
      const cur = game.reviewData[game.reviewIndex];
      if (cur) {
        if (cur.move) {
          const f = cellEl(cur.move.from.r, cur.move.from.c);
          const t = cellEl(cur.move.to.r, cur.move.to.c);
          if (f) f.classList.add('ch-last-from');
          if (t) t.classList.add('ch-last-to');
        }
        if (cur.bestMove && (cur.category.key === 'inacc' || cur.category.key === 'mistake' || cur.category.key === 'blunder')) {
          const bf = cellEl(cur.bestMove.from.r, cur.bestMove.from.c);
          const bt = cellEl(cur.bestMove.to.r, cur.bestMove.to.c);
          if (bf) bf.classList.add('ch-best-from');
          if (bt) bt.classList.add('ch-best-to');
        }
      }
    } else {
      if (game.lastMove) {
        const f = cellEl(game.lastMove.from.r, game.lastMove.from.c);
        const t = cellEl(game.lastMove.to.r, game.lastMove.to.c);
        if (f) f.classList.add('ch-last-from');
        if (t) t.classList.add('ch-last-to');
      }

      if (!game.gameOver && inCheck(game.state, game.state.turn)) {
        const k = findKing(game.state.board, game.state.turn);
        if (k) {
          const kEl = cellEl(k.r, k.c);
          if (kEl) kEl.classList.add('ch-check');
        }
      }

      if (game.selected) {
        const selEl = cellEl(game.selected.r, game.selected.c);
        if (selEl) selEl.classList.add('ch-selected');
        for (const m of game.legalMoves) {
          const target = cellEl(m.to.r, m.to.c);
          if (!target) continue;
          if (m.capture) target.classList.add('ch-capture');
          else target.classList.add('ch-move');
        }
      }
    }

    // Фигуры
    for (const child of el.board.children) {
      const r = Number(child.dataset.r);
      const c = Number(child.dataset.c);
      const p = activeState ? activeState.board[idx(r, c)] : null;
      if (p) {
        const span = document.createElement('span');
        span.className = 'ch-piece ch-piece--' + (colorOf(p) === WHITE ? 'w' : 'b');
        span.textContent = PIECE_UNICODE[p];
        child.appendChild(span);
      }
    }
  }

  function renderCaptured() {
    const botColor = opp(game.playerColor);
    el.capByPlayer.textContent = game.captured[botColor]
      .map(p => PIECE_UNICODE[p]).join(' ');
    el.capByBot.textContent = game.captured[game.playerColor]
      .map(p => PIECE_UNICODE[p]).join(' ');
  }

  function setStatus(text) {
    el.statusText.textContent = text;
  }

  /* ============================================================
     ИГРОВОЙ ЦИКЛ
     ============================================================ */

  function newGame() {
    exitAnalysis(true);
    game.state = createState();
    game.selected = null;
    game.legalMoves = [];
    game.lastMove = null;
    game.captured = { w: [], b: [] };
    game.gameOver = false;
    game.resultText = '';
    game.thinking = false;
    game.awaitingPromotion = null;
    game.history = [];
    game.reviewMode = false;
    game.reviewData = [];
    game.reviewIndex = -1;
    game.reviewBoard = null;

    el.resultOverlay.classList.add('hidden');
    el.promoOverlay.classList.add('hidden');
    el.analysisPanel.classList.add('hidden');
    el.wrap.classList.remove('analysis-mode');

    if (el.settings) el.settings.style.display = '';
    if (el.status) el.status.style.display = '';
    if (el.capByPlayer) el.capByPlayer.parentElement.style.display = '';

    renderBoard();
    renderCaptured();

    if (game.playerColor === WHITE) {
      setStatus('Ваш ход (белые)');
    } else {
      setStatus('Ход бота...');
      setTimeout(botMove, 300);
    }
  }

  function onCellClick(r, c) {
    if (game.reviewMode) return;
    if (game.gameOver || game.thinking || game.awaitingPromotion) return;
    if (game.state.turn !== game.playerColor) return;

    const piece = game.state.board[idx(r, c)];

    if (game.selected) {
      const move = game.legalMoves.find(m => m.to.r === r && m.to.c === c);
      if (move) {
        handlePlayerMove(move);
        return;
      }
    }

    if (piece && colorOf(piece) === game.playerColor) {
      game.selected = { r, c };
      game.legalMoves = generateLegalMoves(game.state, game.playerColor)
        .filter(m => m.from.r === r && m.from.c === c);
      paintBoard();
      return;
    }

    game.selected = null;
    game.legalMoves = [];
    paintBoard();
  }

  function handlePlayerMove(move) {
    if (move.promotion) {
      showPromotionDialog(move);
      return;
    }
    executeMove(move);
  }

  function showPromotionDialog(move) {
    game.awaitingPromotion = move;
    const optionsEl = el.promoOverlay.querySelector('.ch-promo-options');
    optionsEl.innerHTML = '';
    const color = game.playerColor;
    const pieces = ['Q', 'R', 'B', 'N'];
    for (const p of pieces) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ch-promo-btn';
      const pieceChar = color === WHITE ? p : p.toLowerCase();
      b.textContent = PIECE_UNICODE[pieceChar];
      b.addEventListener('click', () => {
        el.promoOverlay.classList.add('hidden');
        game.awaitingPromotion = null;
        executeMove({ ...move, promotion: p });
      });
      optionsEl.appendChild(b);
    }
    el.promoOverlay.classList.remove('hidden');
  }

  function executeMove(move) {
    const stateBefore = cloneState(game.state);
    const notation = moveToUci(move);
    const turn = game.state.turn;

    if (move.capture) {
      game.captured[colorOf(move.capture)].push(move.capture);
    }

    const stateAfter = applyMove(game.state, move);
    game.state = stateAfter;
    game.lastMove = { from: move.from, to: move.to };
    game.selected = null;
    game.legalMoves = [];

    game.history.push({
      stateBefore,
      stateAfter: cloneState(stateAfter),
      move: { ...move },
      turn,
      notation
    });

    renderCaptured();
    paintBoard();

    if (checkGameOver()) return;

    if (game.state.turn !== game.playerColor) {
      setStatus('Ход бота...');
      game.thinking = true;
      setTimeout(botMove, 250);
    } else {
      setStatus(inCheck(game.state, game.playerColor) ? 'Ваш ход — ШАХ!' : 'Ваш ход');
    }
  }

  function botMove() {
    if (game.gameOver) return;
    const botColor = opp(game.playerColor);
    const move = chooseBotMove(game.state, game.difficulty, botColor);
    game.thinking = false;
    if (!move) {
      checkGameOver();
      return;
    }

    const stateBefore = cloneState(game.state);
    const notation = moveToUci(move);
    const turn = game.state.turn;

    if (move.capture) {
      game.captured[colorOf(move.capture)].push(move.capture);
    }

    const stateAfter = applyMove(game.state, move);
    game.state = stateAfter;
    game.lastMove = { from: move.from, to: move.to };

    game.history.push({
      stateBefore,
      stateAfter: cloneState(stateAfter),
      move: { ...move },
      turn,
      notation
    });

    renderCaptured();
    paintBoard();

    if (checkGameOver()) return;

    setStatus(inCheck(game.state, game.playerColor) ? 'Ваш ход — ШАХ!' : 'Ваш ход');
  }

  function checkGameOver() {
    const legal = generateLegalMoves(game.state, game.state.turn);
    if (legal.length === 0) {
      game.gameOver = true;
      if (inCheck(game.state, game.state.turn)) {
        const winner = opp(game.state.turn);
        const winnerIsPlayer = winner === game.playerColor;
        game.resultText = winnerIsPlayer ? 'Мат! Вы победили 🏆' : 'Мат! Бот победил 🤖';
        if (window.MiniGames) {
          if (winnerIsPlayer) {
            window.MiniGames.reportWin('chess', game.difficulty);
          } else if (window.MiniGames.reportLoss) {
            window.MiniGames.reportLoss('chess');
          }
        }
      } else {
        game.resultText = 'Пат — ничья 🤝';
      }
      setStatus(game.resultText);
      showResultOverlay();
      return true;
    }
    return false;
  }

  function showResultOverlay() {
    const titleEl = el.resultOverlay.querySelector('.ch-result-title');
    titleEl.textContent = game.resultText;

    if (el.analysisOpenBtn) {
      el.analysisOpenBtn.disabled = game.history.length === 0;
    }
    el.resultOverlay.classList.remove('hidden');
  }

  /* ============================================================
     АНАЛИЗ ПАРТИИ: запуск, навигация, отображение
     ============================================================ */

  function startAnalysis() {
    if (game.history.length === 0) {
      showResultOverlay();
      return;
    }

    el.resultOverlay.classList.add('hidden');
    el.wrap.classList.add('analysis-mode');
    el.analysisPanel.classList.remove('hidden');

    if (el.settings) el.settings.style.display = 'none';
    if (el.status) el.status.style.display = 'none';
    if (el.capByPlayer) el.capByPlayer.parentElement.style.display = 'none';

    el.analysisProgress.textContent = 'Анализ партии...';

    setTimeout(() => {
      const results = analyzeGame(game.history);
      game.reviewData = results;
      game.reviewMode = true;
      game.reviewIndex = 0;
      game.reviewBoard = results[0].stateAfter;

      el.analysisProgress.textContent = '';
      renderBoard();
      renderReviewStep();
    }, 30);
  }

  function exitAnalysis(silent) {
    if (!game.reviewMode && !el.analysisPanel.classList.contains('hidden')) {
      game.reviewMode = false;
      game.reviewData = [];
      game.reviewIndex = -1;
      game.reviewBoard = null;
      el.analysisPanel.classList.add('hidden');
      el.wrap.classList.remove('analysis-mode');
      if (el.settings) el.settings.style.display = '';
      if (el.status) el.status.style.display = '';
      if (el.capByPlayer) el.capByPlayer.parentElement.style.display = '';
      return;
    }
    if (!game.reviewMode) return;

    game.reviewMode = false;
    game.reviewData = [];
    game.reviewIndex = -1;
    game.reviewBoard = null;

    el.analysisPanel.classList.add('hidden');
    el.wrap.classList.remove('analysis-mode');
    if (el.settings) el.settings.style.display = '';
    if (el.status) el.status.style.display = '';
    if (el.capByPlayer) el.capByPlayer.parentElement.style.display = '';

    if (!silent) {
      if (game.gameOver) showResultOverlay();
      else {
        renderBoard();
        setStatus(inCheck(game.state, game.playerColor) ? 'Ваш ход — ШАХ!' : 'Ваш ход');
      }
    }
  }

  function navigateReview(action) {
    if (!game.reviewMode || game.reviewData.length === 0) return;
    const last = game.reviewData.length - 1;

    if (action === 'first') {
      game.reviewIndex = 0;
    } else if (action === 'last') {
      game.reviewIndex = last;
    } else if (action === 'prev') {
      if (game.reviewIndex > 0) game.reviewIndex--;
    } else if (action === 'next') {
      if (game.reviewIndex < last) game.reviewIndex++;
    }

    const cur = game.reviewData[game.reviewIndex];
    game.reviewBoard = cur.stateAfter;

    paintBoard();
    renderReviewStep();
  }

  function renderReviewStep() {
    if (!game.reviewMode) return;
    const idxNow = game.reviewIndex;
    const cur = game.reviewData[idxNow];
    if (!cur) return;

    const total = game.reviewData.length;

    if (el.analysisHeaderStep) {
      el.analysisHeaderStep.textContent = `Ход ${idxNow + 1} / ${total}`;
    }

    const moveNumber = Math.floor(idxNow / 2) + 1;
    const sideLabel = cur.turn === WHITE ? 'Белые' : 'Чёрные';
    if (el.analysisMoveNum) {
      el.analysisMoveNum.textContent = `${moveNumber}. ${sideLabel}:`;
    }
    if (el.analysisMove) {
      el.analysisMove.textContent = cur.notation;
    }

    if (el.analysisBadge) {
      const cat = cur.category;
      el.analysisBadge.textContent = cat.icon;
      el.analysisBadge.className = 'ch-analysis-badge ch-analysis-badge--' + cat.color;
    }

    if (el.analysisComment) {
      el.analysisComment.textContent = cur.comment;
    }

    if (el.analysisBest) {
      const isOptimal = cur.category.key === 'best' || cur.category.key === 'good';
      if (!isOptimal && cur.bestMove) {
        el.analysisBest.innerHTML = 'Лучший ход: <strong>' + moveToUci(cur.bestMove) + '</strong>';
      } else {
        el.analysisBest.textContent = '';
      }
    }

    if (el.analysisScore) {
      const score = cur.playedScore;
      const absScore = cur.turn === WHITE ? score : -score;
      const pawns = (absScore / 100).toFixed(1);
      const sign = absScore > 0 ? '+' : '';
      el.analysisScore.textContent = `Оценка: ${sign}${pawns} (за белых)`;
    }

    if (el.evalbarWhite) {
      const score = cur.playedScore;
      const absScore = cur.turn === WHITE ? score : -score;
      const p = 1 / (1 + Math.exp(-absScore / 400));
      const pct = Math.max(5, Math.min(95, Math.round(p * 100)));
      el.evalbarWhite.style.width = pct + '%';
    }

    if (el.navButtons) {
      el.navButtons.forEach(btn => {
        const nav = btn.dataset.nav;
        if (nav === 'prev' || nav === 'first') {
          btn.disabled = idxNow === 0;
        } else if (nav === 'next' || nav === 'last') {
          btn.disabled = idxNow === total - 1;
        }
      });
    }
  }

  /* ============================================================
     РЕСАЙЗ
     ============================================================ */
  let chResizeRaf = null;
  window.addEventListener('resize', () => {
    if (chResizeRaf) cancelAnimationFrame(chResizeRaf);
    chResizeRaf = requestAnimationFrame(() => {
      if (!el.board) return;
      const size = computeCellSize();
      el.board.style.setProperty('--ch-cell', size + 'px');
    });
  });

  /* ============================================================
     ИНИЦИАЛИЗАЦИЯ
     ============================================================ */
  function init() {
    if (!el.wrap) buildUI();

    if (el.colorBtns) el.colorBtns.forEach(b =>
      b.classList.toggle('active', b.dataset.color === game.playerColor));
    if (el.diffBtns) el.diffBtns.forEach(b =>
      b.classList.toggle('active', b.dataset.diff === game.difficulty));

    newGame();
  }

  window.Chess = { init, newGame };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (!root.dataset.chInit) {
        root.dataset.chInit = '1';
        init();
      }
    });
  } else {
    if (!root.dataset.chInit) {
      root.dataset.chInit = '1';
      init();
    }
  }
})();
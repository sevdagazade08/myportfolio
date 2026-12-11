(() => {
  const FILES = "abcdefgh";
  const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  const PROMOTIONS = ["q", "r", "b", "n"];
  const KNIGHT_STEPS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KING_STEPS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const DIAGONALS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const STRAIGHTS = [[-1, 0], [0, -1], [0, 1], [1, 0]];
  const SPECIAL_PIECES = {
    a2: "education",
    b1: "interests",
    f1: "personality"
  };

  const otherColor = (color) => color === "w" ? "b" : "w";
  const inBounds = (row, column) => row >= 0 && row < 8 && column >= 0 && column < 8;
  const toSquare = (index) => `${FILES[index % 8]}${8 - Math.floor(index / 8)}`;
  const toIndex = (square) => {
    if (Number.isInteger(square) && square >= 0 && square < 64) return square;
    if (typeof square !== "string" || !/^[a-h][1-8]$/.test(square)) return -1;
    return (8 - Number(square[1])) * 8 + FILES.indexOf(square[0]);
  };
  const copyPiece = (piece) => piece ? { ...piece } : null;

  class ChessEngine {
    constructor() {
      this.reset();
    }

    reset() {
      this.board = Array(64).fill(null);
      this.turn = "w";
      this.castlingRights = "KQkq";
      this.enPassantSquare = null;
      this.halfmoveClock = 0;
      this.fullmoveNumber = 1;
      this.lastMove = null;
      this.positionCounts = new Map();

      const backRank = ["r", "n", "b", "q", "k", "b", "n", "r"];
      for (let column = 0; column < 8; column += 1) {
        this._placePiece(column, backRank[column], "b");
        this._placePiece(8 + column, "p", "b");
        this._placePiece(48 + column, "p", "w");
        this._placePiece(56 + column, backRank[column], "w");
      }

      this._recordPosition();
      return this;
    }

    loadFEN(fen) {
      const fields = String(fen).trim().split(/\s+/);
      if (fields.length !== 6) throw new Error("FEN must contain six fields.");
      const [placement, activeColor, castling, enPassant, halfmove, fullmove] = fields;
      const ranks = placement.split("/");
      if (ranks.length !== 8 || !["w", "b"].includes(activeColor)) {
        throw new Error("FEN has an invalid board or active color.");
      }

      const nextBoard = Array(64).fill(null);
      ranks.forEach((rank, row) => {
        let column = 0;
        for (const token of rank) {
          if (/^[1-8]$/.test(token)) {
            column += Number(token);
          } else if (/^[prnbqkPRNBQK]$/.test(token)) {
            if (column >= 8) throw new Error("FEN rank contains too many squares.");
            const color = token === token.toUpperCase() ? "w" : "b";
            const type = token.toLowerCase();
            const index = row * 8 + column;
            nextBoard[index] = {
              color,
              type,
              id: `fen-${color}-${type}-${toSquare(index)}`,
              specialKey: null
            };
            column += 1;
          } else {
            throw new Error("FEN contains an invalid piece or square count.");
          }
        }
        if (column !== 8) throw new Error("FEN rank must describe eight squares.");
      });

      const kings = { w: 0, b: 0 };
      nextBoard.forEach((piece) => {
        if (piece && piece.type === "k") kings[piece.color] += 1;
      });
      if (kings.w !== 1 || kings.b !== 1) throw new Error("FEN must contain one king per side.");

      const halfmoveNumber = Number(halfmove);
      const fullmoveNumber = Number(fullmove);
      if (!Number.isInteger(halfmoveNumber) || halfmoveNumber < 0 ||
          !Number.isInteger(fullmoveNumber) || fullmoveNumber < 1) {
        throw new Error("FEN move counters are invalid.");
      }
      if (enPassant !== "-" && toIndex(enPassant) < 0) throw new Error("FEN en-passant square is invalid.");
      if (castling !== "-" && !/^(?!.*(.).*\1)[KQkq]+$/.test(castling)) {
        throw new Error("FEN castling rights are invalid.");
      }

      this.board = nextBoard;
      this.turn = activeColor;
      this.castlingRights = castling === "-" ? "" : castling;
      this.enPassantSquare = enPassant === "-" ? null : toIndex(enPassant);
      this.halfmoveClock = halfmoveNumber;
      this.fullmoveNumber = fullmoveNumber;
      this.lastMove = null;
      this.positionCounts = new Map();
      this._recordPosition();
      return this;
    }

    toFEN() {
      const ranks = [];
      for (let row = 0; row < 8; row += 1) {
        let rank = "";
        let emptyCount = 0;
        for (let column = 0; column < 8; column += 1) {
          const piece = this.board[row * 8 + column];
          if (!piece) {
            emptyCount += 1;
          } else {
            if (emptyCount) rank += emptyCount;
            emptyCount = 0;
            rank += piece.color === "w" ? piece.type.toUpperCase() : piece.type;
          }
        }
        if (emptyCount) rank += emptyCount;
        ranks.push(rank);
      }
      return [
        ranks.join("/"),
        this.turn,
        this.castlingRights || "-",
        this.enPassantSquare === null ? "-" : toSquare(this.enPassantSquare),
        this.halfmoveClock,
        this.fullmoveNumber
      ].join(" ");
    }

    squareName(square) {
      const index = toIndex(square);
      return index < 0 ? null : toSquare(index);
    }

    getPiece(square) {
      const index = toIndex(square);
      return index < 0 ? null : copyPiece(this.board[index]);
    }

    getLegalMoves() {
      return this._legalMoves(this.turn);
    }

    getLegalMovesFrom(square) {
      const index = toIndex(square);
      return index < 0 ? [] : this._legalMoves(this.turn).filter((move) => move.from === index);
    }

    playMove(from, to, promotion) {
      const fromIndex = toIndex(from);
      const toIndexValue = toIndex(to);
      if (fromIndex < 0 || toIndexValue < 0) return { ok: false, reason: "invalid-square" };

      const candidates = this._legalMoves(this.turn).filter((move) =>
        move.from === fromIndex && move.to === toIndexValue
      );
      if (!candidates.length) return { ok: false, reason: "illegal-move" };

      let move = candidates[0];
      if (candidates.some((candidate) => candidate.promotion)) {
        if (!PROMOTIONS.includes(promotion)) {
          return { ok: false, reason: "promotion-choice-required", moves: candidates };
        }
        move = candidates.find((candidate) => candidate.promotion === promotion);
      }

      const undo = this._applyMove(move);
      this._recordPosition();
      return {
        ok: true,
        move: { ...move },
        capturedPiece: copyPiece(undo.capturedPiece),
        state: this.getState()
      };
    }

    getState() {
      const legalMoves = this.getLegalMoves();
      const inCheck = this.isInCheck(this.turn);
      if (!legalMoves.length) {
        if (inCheck) {
          return { status: "checkmate", turn: this.turn, winner: otherColor(this.turn), inCheck: true, isGameOver: true };
        }
        return { status: "stalemate", turn: this.turn, winner: null, inCheck: false, isGameOver: true };
      }
      if ((this.positionCounts.get(this._positionKey()) || 0) >= 3) {
        return { status: "draw", drawReason: "threefold repetition", turn: this.turn, winner: null, inCheck, isGameOver: true };
      }
      if (this.halfmoveClock >= 100) {
        return { status: "draw", drawReason: "the fifty-move rule", turn: this.turn, winner: null, inCheck, isGameOver: true };
      }
      if (this._hasInsufficientMaterial()) {
        return { status: "draw", drawReason: "insufficient material", turn: this.turn, winner: null, inCheck, isGameOver: true };
      }
      return { status: inCheck ? "check" : "playing", turn: this.turn, winner: null, inCheck, isGameOver: false };
    }

    isInCheck(color) {
      const kingSquare = this.board.findIndex((piece) => piece && piece.color === color && piece.type === "k");
      return kingSquare < 0 || this.isSquareAttacked(kingSquare, otherColor(color));
    }

    isSquareAttacked(target, byColor) {
      const targetRow = Math.floor(target / 8);
      const targetColumn = target % 8;
      for (let index = 0; index < 64; index += 1) {
        const piece = this.board[index];
        if (!piece || piece.color !== byColor) continue;
        const row = Math.floor(index / 8);
        const column = index % 8;
        const rowDelta = targetRow - row;
        const columnDelta = targetColumn - column;

        if (piece.type === "p") {
          const direction = piece.color === "w" ? -1 : 1;
          if (rowDelta === direction && Math.abs(columnDelta) === 1) return true;
        } else if (piece.type === "n") {
          if (KNIGHT_STEPS.some(([dr, dc]) => dr === rowDelta && dc === columnDelta)) return true;
        } else if (piece.type === "k") {
          if (Math.max(Math.abs(rowDelta), Math.abs(columnDelta)) === 1) return true;
        } else {
          const isDiagonal = Math.abs(rowDelta) === Math.abs(columnDelta);
          const isStraight = rowDelta === 0 || columnDelta === 0;
          if ((piece.type === "b" && !isDiagonal) ||
              (piece.type === "r" && !isStraight) ||
              (piece.type === "q" && !isDiagonal && !isStraight)) continue;
          if (rowDelta === 0 && columnDelta === 0) continue;
          const stepRow = Math.sign(rowDelta);
          const stepColumn = Math.sign(columnDelta);
          let scanRow = row + stepRow;
          let scanColumn = column + stepColumn;
          while (inBounds(scanRow, scanColumn)) {
            const scanIndex = scanRow * 8 + scanColumn;
            if (scanIndex === target) return true;
            if (this.board[scanIndex]) break;
            scanRow += stepRow;
            scanColumn += stepColumn;
          }
        }
      }
      return false;
    }

    chooseComputerMove(depth = 2) {
      if (this.turn !== "w") return null;
      const searchDepth = Math.max(1, Math.min(3, Number(depth) || 2));
      const moves = this._orderMoves(this._legalMoves(this.turn));
      if (!moves.length) return null;

      let bestScore = -Infinity;
      let bestMoves = [];
      for (const move of moves) {
        const undo = this._applyMove(move);
        const score = this._search(searchDepth - 1, -Infinity, Infinity, "w", 1);
        this._undoMove(undo);
        if (score > bestScore) {
          bestScore = score;
          bestMoves = [move];
        } else if (score === bestScore) {
          bestMoves.push(move);
        }
      }
      return { ...bestMoves[Math.floor(Math.random() * bestMoves.length)] };
    }

    _placePiece(index, type, color) {
      const square = toSquare(index);
      this.board[index] = {
        color,
        type,
        id: `${color}-${type}-${square}`,
        specialKey: color === "w" ? SPECIAL_PIECES[square] || null : null
      };
    }

    _legalMoves(color) {
      const legalMoves = [];
      for (const move of this._pseudoLegalMoves(color)) {
        const undo = this._applyMove(move);
        const staysSafe = !this.isInCheck(color);
        this._undoMove(undo);
        if (staysSafe) legalMoves.push(move);
      }
      return legalMoves;
    }

    _pseudoLegalMoves(color) {
      const moves = [];
      for (let from = 0; from < 64; from += 1) {
        const piece = this.board[from];
        if (!piece || piece.color !== color) continue;
        const row = Math.floor(from / 8);
        const column = from % 8;

        if (piece.type === "p") {
          this._addPawnMoves(moves, from, row, column, color);
        } else if (piece.type === "n") {
          for (const [dr, dc] of KNIGHT_STEPS) {
            this._addStepMove(moves, from, row + dr, column + dc, color);
          }
        } else if (piece.type === "b" || piece.type === "r" || piece.type === "q") {
          const directions = piece.type === "b" ? DIAGONALS :
            piece.type === "r" ? STRAIGHTS : [...DIAGONALS, ...STRAIGHTS];
          for (const [dr, dc] of directions) {
            let nextRow = row + dr;
            let nextColumn = column + dc;
            while (inBounds(nextRow, nextColumn)) {
              const target = nextRow * 8 + nextColumn;
              const occupant = this.board[target];
              if (!occupant) {
                moves.push({ from, to: target });
              } else {
                if (occupant.color !== color && occupant.type !== "k") {
                  moves.push({ from, to: target, captureSquare: target });
                }
                break;
              }
              nextRow += dr;
              nextColumn += dc;
            }
          }
        } else if (piece.type === "k") {
          for (const [dr, dc] of KING_STEPS) {
            this._addStepMove(moves, from, row + dr, column + dc, color);
          }
          this._addCastlingMoves(moves, from, color);
        }
      }
      return moves;
    }

    _addPawnMoves(moves, from, row, column, color) {
      const direction = color === "w" ? -1 : 1;
      const startRow = color === "w" ? 6 : 1;
      const finalRow = color === "w" ? 0 : 7;
      const addPawnMove = (to, extra = {}) => {
        if (Math.floor(to / 8) === finalRow) {
          for (const promotion of PROMOTIONS) moves.push({ from, to, promotion, ...extra });
        } else {
          moves.push({ from, to, ...extra });
        }
      };

      const oneRow = row + direction;
      if (inBounds(oneRow, column)) {
        const oneStep = oneRow * 8 + column;
        if (!this.board[oneStep]) {
          addPawnMove(oneStep);
          const twoRow = row + direction * 2;
          const twoStep = twoRow * 8 + column;
          if (row === startRow && !this.board[twoStep]) {
            moves.push({ from, to: twoStep });
          }
        }
      }

      for (const deltaColumn of [-1, 1]) {
        const targetRow = row + direction;
        const targetColumn = column + deltaColumn;
        if (!inBounds(targetRow, targetColumn)) continue;
        const target = targetRow * 8 + targetColumn;
        const occupant = this.board[target];
        if (occupant && occupant.color !== color && occupant.type !== "k") {
          addPawnMove(target, { captureSquare: target });
        } else if (target === this.enPassantSquare) {
          const captureSquare = target + (color === "w" ? 8 : -8);
          const capturedPawn = this.board[captureSquare];
          if (capturedPawn && capturedPawn.color !== color && capturedPawn.type === "p") {
            moves.push({ from, to: target, captureSquare, enPassant: true });
          }
        }
      }
    }

    _addStepMove(moves, from, row, column, color) {
      if (!inBounds(row, column)) return;
      const to = row * 8 + column;
      const occupant = this.board[to];
      if (!occupant) {
        moves.push({ from, to });
      } else if (occupant.color !== color && occupant.type !== "k") {
        moves.push({ from, to, captureSquare: to });
      }
    }

    _addCastlingMoves(moves, from, color) {
      const home = color === "w" ? 60 : 4;
      if (from !== home || this.isSquareAttacked(home, otherColor(color))) return;
      const rights = color === "w" ? { kingSide: "K", queenSide: "Q" } : { kingSide: "k", queenSide: "q" };
      const rookRow = color === "w" ? 7 : 0;
      const kingSideRook = rookRow * 8 + 7;
      const queenSideRook = rookRow * 8;
      const hasRook = (square) => {
        const rook = this.board[square];
        return rook && rook.color === color && rook.type === "r";
      };

      if (this.castlingRights.includes(rights.kingSide) && hasRook(kingSideRook) &&
          !this.board[home + 1] && !this.board[home + 2] &&
          !this.isSquareAttacked(home + 1, otherColor(color)) &&
          !this.isSquareAttacked(home + 2, otherColor(color))) {
        moves.push({
          from: home,
          to: home + 2,
          castle: "kingSide",
          rookFrom: kingSideRook,
          rookTo: home + 1
        });
      }
      if (this.castlingRights.includes(rights.queenSide) && hasRook(queenSideRook) &&
          !this.board[home - 1] && !this.board[home - 2] && !this.board[home - 3] &&
          !this.isSquareAttacked(home - 1, otherColor(color)) &&
          !this.isSquareAttacked(home - 2, otherColor(color))) {
        moves.push({
          from: home,
          to: home - 2,
          castle: "queenSide",
          rookFrom: queenSideRook,
          rookTo: home - 1
        });
      }
    }

    _applyMove(move) {
      const piece = this.board[move.from];
      const captureSquare = move.captureSquare === undefined ? move.to : move.captureSquare;
      const undo = {
        from: move.from,
        to: move.to,
        fromPiece: piece,
        toPiece: this.board[move.to],
        captureSquare,
        capturedPiece: this.board[captureSquare],
        castlingRights: this.castlingRights,
        enPassantSquare: this.enPassantSquare,
        halfmoveClock: this.halfmoveClock,
        fullmoveNumber: this.fullmoveNumber,
        turn: this.turn,
        lastMove: this.lastMove,
        rookFrom: move.rookFrom,
        rookTo: move.rookTo,
        rookPiece: move.rookFrom === undefined ? null : this.board[move.rookFrom],
        rookDestinationPiece: move.rookTo === undefined ? null : this.board[move.rookTo]
      };
      const movingColor = piece.color;

      this.board[move.from] = null;
      if (captureSquare !== move.to) this.board[captureSquare] = null;
      this.board[move.to] = move.promotion
        ? { ...piece, type: move.promotion }
        : piece;
      if (move.rookFrom !== undefined) {
        this.board[move.rookTo] = this.board[move.rookFrom];
        this.board[move.rookFrom] = null;
      }

      const removeRight = (right) => {
        this.castlingRights = this.castlingRights.replace(right, "");
      };
      if (piece.type === "k") {
        for (const right of movingColor === "w" ? ["K", "Q"] : ["k", "q"]) removeRight(right);
      }
      if (piece.type === "r") this._removeRookRight(move.from, movingColor, removeRight);
      if (undo.capturedPiece && undo.capturedPiece.type === "r") {
        this._removeRookRight(captureSquare, undo.capturedPiece.color, removeRight);
      }

      this.enPassantSquare = null;
      if (piece.type === "p" && Math.abs(move.to - move.from) === 16) {
        this.enPassantSquare = (move.to + move.from) / 2;
      }
      this.halfmoveClock = piece.type === "p" || undo.capturedPiece ? 0 : this.halfmoveClock + 1;
      if (movingColor === "b") this.fullmoveNumber += 1;
      this.turn = otherColor(movingColor);
      this.lastMove = {
        from: move.from,
        to: move.to,
        color: movingColor,
        capture: Boolean(undo.capturedPiece),
        promotion: move.promotion || null
      };
      return undo;
    }

    _undoMove(undo) {
      this.board[undo.from] = undo.fromPiece;
      this.board[undo.to] = undo.toPiece;
      if (undo.captureSquare !== undo.to) this.board[undo.captureSquare] = undo.capturedPiece;
      if (undo.rookFrom !== undefined) {
        this.board[undo.rookFrom] = undo.rookPiece;
        this.board[undo.rookTo] = undo.rookDestinationPiece;
      }
      this.castlingRights = undo.castlingRights;
      this.enPassantSquare = undo.enPassantSquare;
      this.halfmoveClock = undo.halfmoveClock;
      this.fullmoveNumber = undo.fullmoveNumber;
      this.turn = undo.turn;
      this.lastMove = undo.lastMove;
    }

    _removeRookRight(square, color, removeRight) {
      if (color === "w" && square === 63) removeRight("K");
      if (color === "w" && square === 56) removeRight("Q");
      if (color === "b" && square === 7) removeRight("k");
      if (color === "b" && square === 0) removeRight("q");
    }

    _recordPosition() {
      const key = this._positionKey();
      this.positionCounts.set(key, (this.positionCounts.get(key) || 0) + 1);
    }

    _positionKey() {
      let placement = "";
      for (let index = 0; index < 64; index += 1) {
        const piece = this.board[index];
        placement += piece ? `${piece.color}${piece.type}` : "--";
      }
      let effectiveEnPassant = "-";
      if (this.enPassantSquare !== null) {
        const row = Math.floor(this.enPassantSquare / 8);
        const column = this.enPassantSquare % 8;
        const sourceRow = row + (this.turn === "w" ? 1 : -1);
        const canCapture = [-1, 1].some((delta) => {
          const sourceColumn = column + delta;
          if (!inBounds(sourceRow, sourceColumn)) return false;
          const pawn = this.board[sourceRow * 8 + sourceColumn];
          return pawn && pawn.color === this.turn && pawn.type === "p";
        });
        if (canCapture) effectiveEnPassant = toSquare(this.enPassantSquare);
      }
      return `${placement} ${this.turn} ${this.castlingRights || "-"} ${effectiveEnPassant}`;
    }

    _hasInsufficientMaterial() {
      const material = this.board.filter((piece) => piece && piece.type !== "k");
      if (material.some((piece) => ["p", "r", "q"].includes(piece.type))) return false;
      if (material.length === 0) return true;
      if (material.length === 1) return ["b", "n"].includes(material[0].type);
      if (material.every((piece) => piece.type === "b")) {
        const squareColors = this.board
          .map((piece, index) => piece && piece.type === "b" ? (Math.floor(index / 8) + index % 8) % 2 : null)
          .filter((color) => color !== null);
        return squareColors.every((color) => color === squareColors[0]);
      }
      return false;
    }

    _orderMoves(moves) {
      return moves.sort((first, second) => this._moveOrderScore(second) - this._moveOrderScore(first));
    }

    _moveOrderScore(move) {
      const captureSquare = move.captureSquare === undefined ? move.to : move.captureSquare;
      const captured = this.board[captureSquare];
      const attacker = this.board[move.from];
      const captureScore = captured ? PIECE_VALUES[captured.type] * 10 - PIECE_VALUES[attacker.type] : 0;
      return captureScore + (move.promotion ? PIECE_VALUES[move.promotion] : 0);
    }

    _search(depth, alpha, beta, perspective, ply) {
      const moves = this._legalMoves(this.turn);
      const inCheck = this.isInCheck(this.turn);
      if (!moves.length) {
        if (!inCheck) return 0;
        return this.turn === perspective ? -100000 + ply : 100000 - ply;
      }
      if (this.halfmoveClock >= 100 || this._hasInsufficientMaterial()) return 0;
      if (depth <= 0) return this._evaluate(perspective);

      this._orderMoves(moves);
      const maximizing = this.turn === perspective;
      let bestScore = maximizing ? -Infinity : Infinity;
      for (const move of moves) {
        const undo = this._applyMove(move);
        const score = this._search(depth - 1, alpha, beta, perspective, ply + 1);
        this._undoMove(undo);
        if (maximizing) {
          bestScore = Math.max(bestScore, score);
          alpha = Math.max(alpha, bestScore);
        } else {
          bestScore = Math.min(bestScore, score);
          beta = Math.min(beta, bestScore);
        }
        if (beta <= alpha) break;
      }
      return bestScore;
    }

    _evaluate(perspective) {
      let score = 0;
      for (let index = 0; index < 64; index += 1) {
        const piece = this.board[index];
        if (!piece) continue;
        const row = Math.floor(index / 8);
        const column = index % 8;
        const sign = piece.color === "w" ? 1 : -1;
        const center = 7 - Math.abs(3.5 - row) - Math.abs(3.5 - column);
        let positional = 0;
        if (piece.type === "p") positional += (piece.color === "w" ? 6 - row : row - 1) * 4;
        if (["n", "b"].includes(piece.type)) positional += center * 4;
        score += sign * (PIECE_VALUES[piece.type] + positional);
      }
      return perspective === "w" ? score : -score;
    }
  }

  window.PortfolioChessEngine = ChessEngine;
})();

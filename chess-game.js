(() => {
  const board = document.querySelector("#chess-board");
  if (!board || !window.PortfolioChessEngine) {
    throw new Error("The About page chessboard requires its board and rules engine.");
  }

  const COMPUTER = "w";
  const PLAYER = "b";
  const symbols = {
    w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
    b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" }
  };
  const pieceNames = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
  const stories = {
    education: {
      topic: "01 / EDUCATION",
      title: "My university journey",
      copy: "I’m studying in the Foundation Program at ADA University. I’m building my academic foundation while exploring the subjects that interest me."
    },
    interests: {
      topic: "02 / INTERESTS & SKILLS",
      title: "What I enjoy learning",
      copy: "Mathematics, programming, and technology are my main academic interests. I enjoy logical thinking and creative problem-solving. I’m a beginner in Python and continue to practice its basic concepts."
    },
    personality: {
      topic: "03 / PERSONALITY & GOALS",
      title: "How I approach what’s next",
      copy: "I’m thoughtful, curious, analytical, and independent. I like learning new things and finding patterns in problems. I want to keep developing my skills and explore more of technology."
    }
  };

  const statusLabel = document.querySelector("#chess-status");
  const progressCount = document.querySelector("#chess-progress-count");
  const infoDialog = document.querySelector("#chess-info-dialog");
  const infoTopic = document.querySelector("#chess-info-topic");
  const infoTitle = document.querySelector("#chess-info-title");
  const infoCopy = document.querySelector("#chess-info-copy");
  const infoContinue = document.querySelector("#chess-info-continue");
  const promotionDialog = document.querySelector("#chess-promotion-dialog");
  const promotionCancel = document.querySelector("#chess-promotion-cancel");
  const thanksDialog = document.querySelector("#chess-thanks-dialog");
  const thanksClose = document.querySelector("#chess-thanks-close");
  const restartButton = document.querySelector("#chess-restart");
  const newGameButton = document.querySelector("#chess-new-game");
  const engine = new window.PortfolioChessEngine();
  const discovered = new Set();
  const squares = [];
  const pieceElements = new Map();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let selectedSquare = null;
  let dragFrom = null;
  let focusedDisplayIndex = 59;
  let paused = false;
  let thinking = false;
  let pendingPromotion = null;
  let pendingThanks = false;
  let thanksShown = false;
  let computerTimer = null;

  const displayToSquare = (displayIndex) => engine.squareName(63 - displayIndex);
  const displayToIndex = (displayIndex) => 63 - displayIndex;
  const playerCanMove = () => !paused && !thinking && engine.turn === PLAYER && !engine.getState().isGameOver;

  const createBoard = () => {
    for (let displayIndex = 0; displayIndex < 64; displayIndex += 1) {
      const square = document.createElement("button");
      square.className = "chess-square";
      square.type = "button";
      square.dataset.displayIndex = String(displayIndex);
      square.tabIndex = displayIndex === focusedDisplayIndex ? 0 : -1;
      square.addEventListener("click", () => handleSquareClick(square.dataset.square));
      square.addEventListener("focus", () => {
        focusedDisplayIndex = displayIndex;
        squares.forEach((item, index) => { item.tabIndex = index === focusedDisplayIndex ? 0 : -1; });
      });
      square.addEventListener("keydown", (event) => moveBoardFocus(event, displayIndex));
      square.addEventListener("dragstart", (event) => {
        const from = square.dataset.square;
        const piece = engine.getPiece(from);
        if (!playerCanMove() || !piece || piece.color !== PLAYER) {
          event.preventDefault();
          return;
        }
        dragFrom = from;
        selectedSquare = from;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", from);
        const legalMoves = new Map(engine.getLegalMovesFrom(from).map((move) => [
          engine.squareName(move.to), move
        ]));
        squares.forEach((target) => {
          const targetName = target.dataset.square;
          const move = legalMoves.get(targetName);
          const isCapture = move && (engine.getPiece(targetName) || move.enPassant);
          target.classList.toggle("is-selected", targetName === from);
          target.classList.toggle("is-legal-move", Boolean(move));
          target.classList.toggle("is-capture-move", Boolean(isCapture));
          target.setAttribute("aria-pressed", String(targetName === from));
        });
      });
      square.addEventListener("dragover", (event) => {
        if (dragFrom) event.preventDefault();
      });
      square.addEventListener("drop", (event) => {
        event.preventDefault();
        const from = dragFrom || event.dataTransfer.getData("text/plain");
        dragFrom = null;
        if (from) attemptHumanMove(from, square.dataset.square);
      });
      square.addEventListener("dragend", () => { dragFrom = null; });
      board.append(square);
      squares.push(square);
    }
  };

  const moveBoardFocus = (event, displayIndex) => {
    const direction = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0]
    }[event.key];
    if (!direction) return;
    const row = Math.floor(displayIndex / 8) + direction[0];
    const column = displayIndex % 8 + direction[1];
    if (row < 0 || row > 7 || column < 0 || column > 7) return;
    event.preventDefault();
    squares[row * 8 + column].focus();
  };

  const renderBoard = (animatePieces = false) => {
    const state = engine.getState();
    const legalFromSelected = selectedSquare ? engine.getLegalMovesFrom(selectedSquare) : [];
    const lastMove = engine.lastMove;
    const previousRects = new Map();
    if (animatePieces && !reducedMotion) {
      pieceElements.forEach((element, id) => {
        if (element.isConnected) previousRects.set(id, element.getBoundingClientRect());
      });
    }
    let movingPieces = 0;
    for (let displayIndex = 0; displayIndex < 64; displayIndex += 1) {
      const squareButton = squares[displayIndex];
      const index = displayToIndex(displayIndex);
      const name = displayToSquare(displayIndex);
      const row = Math.floor(index / 8);
      const column = index % 8;
      const piece = engine.getPiece(name);
      const legalMove = legalFromSelected.find((move) => move.to === index);
      const isCapture = legalMove && (
        Boolean(engine.getPiece(name)) || Boolean(legalMove.enPassant)
      );
      squareButton.dataset.square = name;
      squareButton.classList.toggle("chess-square--light", (row + column) % 2 === 0);
      squareButton.classList.toggle("chess-square--dark", (row + column) % 2 !== 0);
      squareButton.classList.toggle("is-selected", selectedSquare === name);
      squareButton.classList.toggle("is-legal-move", Boolean(legalMove));
      squareButton.classList.toggle("is-capture-move", Boolean(isCapture));
      squareButton.classList.toggle("is-last-move", Boolean(lastMove && (lastMove.from === index || lastMove.to === index)));
      squareButton.classList.toggle("is-special-piece", Boolean(piece && piece.specialKey));
      squareButton.classList.toggle("is-check", Boolean(piece && piece.type === "k" && piece.color === state.turn && state.inCheck));
      squareButton.disabled = paused || thinking || state.isGameOver || state.turn !== PLAYER;
      squareButton.draggable = Boolean(piece && piece.color === PLAYER && !squareButton.disabled);
      squareButton.setAttribute("aria-pressed", String(selectedSquare === name));

      const content = [];
      if (piece) {
        let pieceElement = pieceElements.get(piece.id);
        if (!pieceElement) {
          pieceElement = document.createElement("span");
          pieceElement.className = "chess-piece";
          pieceElements.set(piece.id, pieceElement);
        }
        pieceElement.className = `chess-piece chess-piece--${piece.color}`;
        pieceElement.textContent = symbols[piece.color][piece.type];
        pieceElement.dataset.pieceId = piece.id;
        pieceElement.setAttribute("aria-hidden", "true");
        content.push(pieceElement);
        if (piece.specialKey) {
          const marker = document.createElement("span");
          marker.className = "chess-special-marker";
          marker.textContent = "✦";
          marker.setAttribute("aria-hidden", "true");
          content.push(marker);
        }
      }
      if (Math.floor(displayIndex / 8) === 7) {
        const fileLabel = document.createElement("span");
        fileLabel.className = "chess-coordinate chess-coordinate--file";
        fileLabel.textContent = name[0];
        fileLabel.setAttribute("aria-hidden", "true");
        content.push(fileLabel);
      }
      if (displayIndex % 8 === 0) {
        const rankLabel = document.createElement("span");
        rankLabel.className = "chess-coordinate chess-coordinate--rank";
        rankLabel.textContent = name[1];
        rankLabel.setAttribute("aria-hidden", "true");
        content.push(rankLabel);
      }
      squareButton.replaceChildren(...content);

      const description = piece
        ? `${piece.color === PLAYER ? "Black" : "White"} ${pieceNames[piece.type]}`
        : "empty";
      const specialDescription = piece && piece.specialKey
        ? discovered.has(piece.specialKey) ? ", story already discovered" : ", marked story piece"
        : "";
      const moveDescription = legalMove ? isCapture ? ", legal capture" : ", legal destination" : "";
      squareButton.setAttribute("aria-label", `${name}, ${description}${specialDescription}${moveDescription}`);
    }
    if (animatePieces && !reducedMotion) {
      pieceElements.forEach((element, id) => {
        const previous = previousRects.get(id);
        if (!previous || !element.isConnected) return;
        const current = element.getBoundingClientRect();
        const deltaX = previous.left - current.left;
        const deltaY = previous.top - current.top;
        if (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1) return;
        movingPieces += 1;
        element.style.transition = "none";
        element.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
        element.getBoundingClientRect();
        requestAnimationFrame(() => {
          element.style.transition = "transform .26s cubic-bezier(.2,.7,.2,1)";
          element.style.transform = "translate(0, 0)";
        });
        window.setTimeout(() => {
          element.style.transition = "";
          element.style.transform = "";
        }, 300);
      });
    }
    updateDiscoveryPanel();
    updateGameStatus(state);
    return movingPieces;
  };

  const updateDiscoveryPanel = () => {
    progressCount.textContent = `${discovered.size} / ${Object.keys(stories).length}`;
    Object.keys(stories).forEach((key) => {
      const row = document.querySelector(`[data-discovery="${key}"]`);
      const isDiscovered = discovered.has(key);
      row.classList.toggle("is-discovered", isDiscovered);
      row.querySelector(".chess-discovery-state").textContent = isDiscovered ? "Revealed" : "Hidden";
    });
  };

  const updateGameStatus = (state = engine.getState(), message = "") => {
    if (message) {
      statusLabel.textContent = message;
      return;
    }
    if (state.status === "checkmate") {
      statusLabel.textContent = `${state.winner === PLAYER ? "You win" : "The computer wins"} by checkmate.`;
    } else if (state.status === "stalemate") {
      statusLabel.textContent = "The game is a stalemate.";
    } else if (state.status === "draw") {
      statusLabel.textContent = `The game is drawn by ${state.drawReason}.`;
    } else if (thinking) {
      statusLabel.textContent = "The computer is thinking as White…";
    } else if (paused) {
      statusLabel.textContent = "A story is open. Close it to continue the game.";
    } else if (state.inCheck) {
      statusLabel.textContent = `${state.turn === PLAYER ? "Your king" : "The computer’s king"} is in check.`;
    } else if (state.turn === PLAYER) {
      statusLabel.textContent = "Your turn as Black. Select or drag a piece.";
    } else {
      statusLabel.textContent = "The computer’s turn as White.";
    }
  };

  const handleSquareClick = (square) => {
    if (!playerCanMove()) return;
    const piece = engine.getPiece(square);
    if (selectedSquare) {
      const candidates = engine.getLegalMovesFrom(selectedSquare).filter((move) =>
        engine.squareName(move.to) === square
      );
      if (candidates.length) {
        if (candidates.some((move) => move.promotion)) {
          requestPromotion(selectedSquare, square);
        } else {
          attemptHumanMove(selectedSquare, square);
        }
        return;
      }
    }
    if (piece && piece.color === PLAYER) {
      selectedSquare = square;
      renderBoard();
    } else if (selectedSquare) {
      selectedSquare = null;
      renderBoard();
    }
  };

  const attemptHumanMove = (from, to, promotion) => {
    if (!playerCanMove()) return;
    const result = engine.playMove(from, to, promotion);
    if (!result.ok) {
      if (result.reason === "promotion-choice-required") requestPromotion(from, to);
      else updateGameStatus(engine.getState(), "That move is not legal.");
      return;
    }
    selectedSquare = null;
    applyMoveResult(result, "human");
  };

  const animateCapture = (square) => {
    if (reducedMotion) return;
    const capturedSquare = squares.find((item) => item.dataset.square === square);
    const capturedPiece = capturedSquare && capturedSquare.querySelector(".chess-piece");
    if (!capturedPiece) return;
    const rect = capturedPiece.getBoundingClientRect();
    const ghost = capturedPiece.cloneNode(true);
    ghost.classList.add("chess-piece-capture");
    Object.assign(ghost.style, {
      position: "fixed",
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      zIndex: "30",
      transition: "opacity .24s ease, transform .24s ease"
    });
    document.body.append(ghost);
    requestAnimationFrame(() => {
      ghost.style.opacity = "0";
      ghost.style.transform = "scale(.38) translateY(-8px)";
    });
    window.setTimeout(() => ghost.remove(), 280);
  };

  const applyMoveResult = async (result, actor) => {
    const capturedSpecial = result.capturedPiece && result.capturedPiece.specialKey;
    const shouldReveal = actor === "human" && capturedSpecial && !discovered.has(capturedSpecial);
    if (result.capturedPiece) {
      const captureSquare = result.move.captureSquare === undefined
        ? result.move.to
        : result.move.captureSquare;
      animateCapture(engine.squareName(captureSquare));
    }
    const movingPieces = renderBoard(true);
    if (movingPieces) await new Promise((resolve) => window.setTimeout(resolve, 270));
    if (shouldReveal) {
      revealStory(capturedSpecial);
      return;
    }
    if (!result.state.isGameOver && engine.turn === COMPUTER) startComputerTurn();
  };

  const requestPromotion = (from, to) => {
    pendingPromotion = { from, to };
    paused = true;
    renderBoard();
    updateGameStatus(engine.getState(), "Choose a piece for your promoted pawn.");
    promotionDialog.showModal();
  };

  const finishPromotion = (promotion) => {
    if (!pendingPromotion) return;
    const move = pendingPromotion;
    pendingPromotion = null;
    paused = false;
    promotionDialog.close();
    attemptHumanMove(move.from, move.to, promotion);
  };

  const cancelPromotion = () => {
    pendingPromotion = null;
    paused = false;
    selectedSquare = null;
    if (promotionDialog.open) promotionDialog.close();
    renderBoard();
  };

  const revealStory = (key) => {
    const story = stories[key];
    discovered.add(key);
    paused = true;
    pendingThanks = discovered.size === Object.keys(stories).length && !thanksShown;
    infoTopic.textContent = story.topic;
    infoTitle.textContent = story.title;
    infoCopy.textContent = story.copy;
    renderBoard();
    updateGameStatus(engine.getState(), "A story has been unlocked.");
    infoDialog.showModal();
  };

  const continueGame = () => {
    paused = false;
    renderBoard();
    const state = engine.getState();
    if (!state.isGameOver && engine.turn === COMPUTER) startComputerTurn();
  };

  const startComputerTurn = () => {
    if (computerTimer !== null) window.clearTimeout(computerTimer);
    const state = engine.getState();
    if (paused || state.isGameOver || engine.turn !== COMPUTER) {
      thinking = false;
      renderBoard();
      return;
    }
    thinking = true;
    renderBoard();
    updateGameStatus(state, "The computer is thinking as White…");
    computerTimer = window.setTimeout(() => {
      computerTimer = null;
      if (paused || engine.turn !== COMPUTER) return;
      const move = engine.chooseComputerMove(2);
      if (!move) {
        thinking = false;
        renderBoard();
        return;
      }
      const result = engine.playMove(engine.squareName(move.from), engine.squareName(move.to), move.promotion);
      if (!result.ok) throw new Error(`The computer selected an illegal move: ${result.reason}.`);
      thinking = false;
      void applyMoveResult(result, "computer");
    }, 420);
  };

  const startNewPosition = (clearDiscoveries) => {
    if (computerTimer !== null) window.clearTimeout(computerTimer);
    computerTimer = null;
    engine.reset();
    selectedSquare = null;
    dragFrom = null;
    paused = false;
    thinking = false;
    pendingPromotion = null;
    pendingThanks = false;
    thanksShown = false;
    if (clearDiscoveries) discovered.clear();
    renderBoard();
    startComputerTurn();
  };

  infoContinue.addEventListener("click", () => infoDialog.close());
  infoDialog.addEventListener("close", () => {
    if (pendingThanks) {
      pendingThanks = false;
      thanksShown = true;
      thanksDialog.showModal();
    } else {
      continueGame();
    }
  });
  thanksClose.addEventListener("click", () => thanksDialog.close());
  thanksDialog.addEventListener("close", continueGame);
  promotionDialog.querySelectorAll("[data-promotion]").forEach((button) => {
    button.addEventListener("click", () => finishPromotion(button.dataset.promotion));
  });
  promotionCancel.addEventListener("click", cancelPromotion);
  promotionDialog.addEventListener("cancel", () => {
    pendingPromotion = null;
    paused = false;
    selectedSquare = null;
    renderBoard();
  });
  restartButton.addEventListener("click", () => startNewPosition(false));
  newGameButton.addEventListener("click", () => startNewPosition(true));

  createBoard();
  renderBoard();
  startComputerTurn();
})();

(() => {
  const board = document.querySelector("#chess-board");
  if (!board) throw new Error("The About page mini-chess game requires its board.");

  const symbols = { knight: "♘", rook: "♖", bishop: "♗", king: "♚" };
  const pieces = {
    knight: { color: "white", type: "knight", position: "f2" },
    rook: { color: "white", type: "rook", position: "b1" },
    bishop: { color: "white", type: "bishop", position: "h7" },
    king: { color: "black", type: "king", position: "g4" }
  };
  const rounds = [
    {
      piece: "knight",
      from: "f2",
      kingSquare: "g4",
      nextKingSquare: "b5",
      label: "KNIGHT MOVE",
      factLabel: "01 / THE UNEXPECTED SIDE",
      title: "The unexpected side",
      fact: "A little plot twist about me... I once thought my future was in chemistry, but somehow mathematics and programming changed my direction."
    },
    {
      piece: "rook",
      from: "b1",
      kingSquare: "b5",
      nextKingSquare: "e4",
      label: "ROOK MOVE",
      factLabel: "02 / THE ACADEMIC SIDE",
      title: "The academic side",
      fact: "Numbers are my thing. I study Mathematics at ADA University and also teach mathematics. I enjoy making complicated concepts easier to understand."
    },
    {
      piece: "bishop",
      from: "h7",
      kingSquare: "e4",
      nextKingSquare: "h8",
      label: "BISHOP MOVE",
      factLabel: "03 / THE PUZZLE LOVER",
      title: "The puzzle lover",
      fact: "I love playing Sudoku and chess. I enjoy solving puzzles, challenging my mind and finding patterns."
    }
  ];

  const roundLabel = document.querySelector("#chess-round-label");
  const pieceLabel = document.querySelector("#chess-piece-label");
  const statusLabel = document.querySelector("#chess-status");
  const panel = document.querySelector("#chess-panel");
  const factLabel = document.querySelector("#chess-fact-label");
  const panelTitle = document.querySelector("#chess-panel-title");
  const panelCopy = document.querySelector("#chess-panel-copy");
  const progressBar = document.querySelector(".mini-chess-progress");
  const progressFill = document.querySelector(".mini-chess-progress-fill");
  const progressLabel = document.querySelector("#chess-progress-label");
  const finishPhoto = document.querySelector("#chess-finish-photo");
  const celebrationEffects = document.querySelector("#chess-celebration");
  const finishPanel = document.querySelector("#chess-finish");
  const replayButton = document.querySelector("#chess-replay");
  const squareElements = new Map();
  const pieceElements = new Map();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let roundIndex = 0;
  let selectedPiece = null;
  let dragFrom = null;
  let isAnimating = false;
  let isComplete = false;
  let celebrationAudioContext = null;
  let celebrationSoundPlayed = false;
  let audioSupportWarningShown = false;

  const currentRound = () => rounds[roundIndex] || null;
  const activePiece = () => currentRound()?.piece || null;
  const findPieceAt = (square) => Object.keys(pieces).find((key) => pieces[key].position === square) || null;
  const squareColor = (square) => {
    const column = square.charCodeAt(0) - 97;
    const row = Number(square[1]);
    return (column + row) % 2 === 0 ? "mini-chess-square--light" : "mini-chess-square--dark";
  };

  const createBoard = () => {
    for (let rank = 8; rank >= 1; rank -= 1) {
      for (let file = 0; file < 8; file += 1) {
        const squareName = `${String.fromCharCode(97 + file)}${rank}`;
        const square = document.createElement("button");
        square.type = "button";
        square.className = `mini-chess-square ${squareColor(squareName)}`;
        square.dataset.square = squareName;
        square.addEventListener("click", () => handleSquareClick(squareName));
        square.addEventListener("dragover", (event) => {
          if (dragFrom && squareName === pieces.king.position) event.preventDefault();
        });
        square.addEventListener("drop", (event) => {
          event.preventDefault();
          const pieceId = dragFrom || event.dataTransfer.getData("text/plain");
          dragFrom = null;
          if (pieceId) attemptCapture(pieceId, squareName);
        });
        squareElements.set(squareName, square);
        board.append(square);
      }
    }
  };

  const createPiece = (pieceId) => {
    const piece = document.createElement("span");
    piece.className = `mini-chess-piece mini-chess-piece--${pieceId}`;
    piece.textContent = symbols[pieceId];
    piece.setAttribute("aria-hidden", "true");
    if (pieceId !== "king") {
      piece.addEventListener("dragstart", (event) => {
        if (isAnimating || isComplete || pieceId !== activePiece()) {
          event.preventDefault();
          return;
        }
        dragFrom = pieceId;
        selectedPiece = pieceId;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", pieceId);
        squareElements.get(pieces[pieceId].position).classList.add("is-selected");
      });
      piece.addEventListener("dragend", () => { dragFrom = null; });
    }
    pieceElements.set(pieceId, piece);
    return piece;
  };

  const renderBoard = () => {
    squareElements.forEach((square, squareName) => {
      square.replaceChildren();
      square.classList.remove("is-selected", "is-king-target", "is-active-piece", "is-legal-destination");
      square.setAttribute("aria-label", `${squareName}, empty`);
      square.tabIndex = 0;
    });

    Object.entries(pieces).forEach(([pieceId, piece]) => {
      const square = squareElements.get(piece.position);
      const element = pieceElements.get(pieceId) || createPiece(pieceId);
      const isActive = !isComplete && pieceId === activePiece();
      const isTarget = pieceId === "king";
      element.draggable = isActive && !isAnimating;
      element.classList.toggle("is-active", isActive);
      square.classList.toggle("is-active-piece", isActive);
      square.classList.toggle("is-king-target", isTarget);
      square.classList.toggle("is-selected", selectedPiece === pieceId);
      square.classList.toggle("is-legal-destination", isActive && isTarget);
      square.append(element);
      square.setAttribute("aria-label", `${piece.position}, ${piece.color} ${piece.type}${isTarget ? ", capture target" : isActive ? ", active piece" : ""}`);
    });

    const round = currentRound();
    roundLabel.textContent = isComplete ? "THREE ROUNDS COMPLETE" : `ROUND 0${roundIndex + 1} / 03`;
    pieceLabel.textContent = isComplete ? "FINISHED" : round.label;
    progressBar.setAttribute("aria-valuenow", String(roundIndex));
    progressFill.style.transform = `scaleX(${roundIndex / rounds.length})`;
    progressLabel.textContent = `${roundIndex} of 3 captures`;
  };

  const setStatus = (message) => {
    statusLabel.textContent = message;
  };

  const getCelebrationAudioContext = () => {
    if (celebrationAudioContext) return celebrationAudioContext;
    if (typeof window.AudioContext !== "function") {
      if (!audioSupportWarningShown) {
        console.error("Web Audio is unavailable; the chess celebration sound cannot play.");
        audioSupportWarningShown = true;
      }
      return null;
    }

    try {
      celebrationAudioContext = new window.AudioContext();
    } catch (error) {
      console.error("Could not initialize the chess celebration sound.", error);
      audioSupportWarningShown = true;
      return null;
    }
    return celebrationAudioContext;
  };

  const primeCelebrationAudio = () => {
    const context = getCelebrationAudioContext();
    if (context?.state === "suspended") {
      context.resume().catch((error) => {
        console.error("Could not resume the chess celebration sound.", error);
      });
    }
  };

  const playCelebrationSound = () => {
    if (celebrationSoundPlayed) return;
    celebrationSoundPlayed = true;
    const context = getCelebrationAudioContext();
    if (!context) return;

    const playNotes = () => {
      if (context.state !== "running") {
        console.error("The chess celebration sound could not start because audio is suspended.");
        return;
      }

      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((frequency, index) => {
        const start = context.currentTime + 0.02 + index * 0.095;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.04, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.23);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.25);
      });
    };

    if (context.state === "running") {
      playNotes();
    } else {
      context.resume().then(playNotes).catch((error) => {
        console.error("Could not play the chess celebration sound.", error);
      });
    }
  };

  const handleSquareClick = (squareName) => {
    if (isAnimating || isComplete) return;
    const pieceId = findPieceAt(squareName);
    const active = activePiece();

    if (selectedPiece === active && squareName === pieces.king.position) {
      attemptCapture(active, squareName);
      return;
    }
    if (pieceId === active) {
      selectedPiece = selectedPiece === active ? null : active;
      renderBoard();
      setStatus(selectedPiece
        ? `Move the ${active} to the highlighted king.`
        : `Select the ${active} to continue.`);
      return;
    }
    if (squareName === pieces.king.position && !selectedPiece) {
      selectedPiece = active;
      renderBoard();
      setStatus(`The ${active} is ready. Move it to the king.`);
      return;
    }
    if (pieceId && pieceId !== active) {
      setStatus(`Only the highlighted ${active} can move this round.`);
    }
  };

  const coordinates = (square) => ({
    file: square.charCodeAt(0) - 97,
    rank: Number(square[1])
  });

  const pathIsClear = (from, to) => {
    const start = coordinates(from);
    const end = coordinates(to);
    const fileStep = Math.sign(end.file - start.file);
    const rankStep = Math.sign(end.rank - start.rank);
    let file = start.file + fileStep;
    let rank = start.rank + rankStep;
    while (file !== end.file || rank !== end.rank) {
      const square = `${String.fromCharCode(97 + file)}${rank}`;
      if (findPieceAt(square)) return false;
      file += fileStep;
      rank += rankStep;
    }
    return true;
  };

  const isValidMove = (pieceId, from, to) => {
    const start = coordinates(from);
    const end = coordinates(to);
    const fileDistance = Math.abs(end.file - start.file);
    const rankDistance = Math.abs(end.rank - start.rank);
    if (pieceId === "knight") return fileDistance === 1 && rankDistance === 2 || fileDistance === 2 && rankDistance === 1;
    if (pieceId === "rook") return (start.file === end.file || start.rank === end.rank) && pathIsClear(from, to);
    if (pieceId === "bishop") return fileDistance === rankDistance && pathIsClear(from, to);
    return false;
  };

  const animateCapture = async (pieceId, kingSquare, nextKingSquare) => {
    const movingPiece = pieceElements.get(pieceId);
    const capturedKing = pieceElements.get("king");
    const sourceSquare = squareElements.get(pieces[pieceId].position);
    const targetSquare = squareElements.get(kingSquare);
    const sourceRect = sourceSquare.getBoundingClientRect();
    const targetRect = targetSquare.getBoundingClientRect();
    targetSquare.append(movingPiece);

    if (!reducedMotion) {
      const moveAnimation = movingPiece.animate([
        { transform: `translate(${sourceRect.left - targetRect.left}px, ${sourceRect.top - targetRect.top}px) scale(.8)` },
        { transform: "translate(0, 0) scale(1)" }
      ], { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)" });
      const captureAnimation = capturedKing.animate([
        { opacity: 1, transform: "scale(1)" },
        { opacity: 0, transform: "scale(.25)" }
      ], { duration: 360, easing: "ease-in" });
      await Promise.all([moveAnimation.finished, captureAnimation.finished]);
    }

    pieces[pieceId].position = kingSquare;
    pieces.king.position = nextKingSquare;
    roundIndex += 1;
    selectedPiece = null;
    isComplete = roundIndex === rounds.length;
    renderBoard();

    if (!reducedMotion) {
      const kingArrival = capturedKing.animate([
        { opacity: 0, transform: "scale(.55)" },
        { opacity: 1, transform: "scale(1)" }
      ], { duration: 320, easing: "cubic-bezier(.2,.7,.2,1)" });
      await kingArrival.finished;
    }
  };

  const showFact = async (round) => {
    panel.classList.add("is-updating");
    if (!reducedMotion) await new Promise((resolve) => window.setTimeout(resolve, 150));
    factLabel.textContent = round.factLabel;
    panelTitle.textContent = round.title;
    panelCopy.textContent = round.fact;
    if (isComplete) {
      finishPhoto.hidden = false;
      celebrationEffects.hidden = false;
      finishPanel.hidden = false;
      playCelebrationSound();
    }
    panel.classList.remove("is-updating");
  };

  const attemptCapture = async (pieceId, destination) => {
    if (isAnimating || isComplete) return;
    const round = currentRound();
    if (pieceId !== round.piece || destination !== pieces.king.position ||
        pieces[pieceId].position !== round.from || destination !== round.kingSquare ||
        !isValidMove(pieceId, pieces[pieceId].position, destination)) {
      setStatus(`Move the ${round.piece} to the highlighted king.`);
      return;
    }

    primeCelebrationAudio();
    isAnimating = true;
    selectedPiece = null;
    setStatus(`${round.piece[0].toUpperCase()}${round.piece.slice(1)} captures the king.`);
    await animateCapture(pieceId, destination, round.nextKingSquare);
    await showFact(round);
    isAnimating = false;
    setStatus(isComplete ? "All three moves are complete." : `Move the ${currentRound().piece} to capture the king.`);
    renderBoard();
  };

  const resetGame = () => {
    pieces.knight.position = "f2";
    pieces.rook.position = "b1";
    pieces.bishop.position = "h7";
    pieces.king.position = rounds[0].kingSquare;
    roundIndex = 0;
    selectedPiece = null;
    dragFrom = null;
    isAnimating = false;
    isComplete = false;
    factLabel.textContent = "Let's Play My Favorite Game";
    panelTitle.textContent = "Start with the knight.";
    panelCopy.textContent = "Select the highlighted piece, then move it to the king.";
    finishPhoto.hidden = true;
    celebrationEffects.hidden = true;
    finishPanel.hidden = true;
    celebrationSoundPlayed = false;
    panel.classList.remove("is-updating");
    renderBoard();
    setStatus("Move the knight to capture the king.");
  };

  replayButton.addEventListener("click", resetGame);
  createBoard();
  renderBoard();
})();

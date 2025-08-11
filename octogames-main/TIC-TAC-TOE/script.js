(() => {
  "use strict";

  /**
   * Game State
   */
  const state = {
    boardCells: /** @type {("X"|"O"|null)[]} */ (Array(9).fill(null)),
    currentPlayer: /** @type {"X"|"O"} */ ("X"),
    gameOver: false,
    mode: /** @type {"ai"|"friend"} */ ("ai"),
    humanMark: /** @type {"X"|"O"} */ ("X"),
  };

  /** DOM Elements */
  const boardEl = document.getElementById("board");
  const cellEls = Array.from(document.querySelectorAll(".cell"));
  const statusTextEl = document.getElementById("statusText");
  const newGameBtn = document.getElementById("newGameBtn");
  const modeRadioEls = Array.from(document.querySelectorAll('input[name="mode"]'));
  const playAsContainer = document.getElementById("playAsContainer");
  const humanMarkRadioEls = Array.from(
    document.querySelectorAll('input[name="humanMark"]')
  );
  const firstPlayerSelect = document.getElementById("firstPlayer");

  /** Constants */
  const WIN_LINES = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];

  /** Utility */
  const getAiMark = () => (state.humanMark === "X" ? "O" : "X");

  function setStatusText(text) {
    statusTextEl.textContent = text;
  }

  function clearBoardUI() {
    cellEls.forEach((cell) => {
      cell.textContent = "";
      cell.classList.remove("x", "o", "win");
      cell.removeAttribute("disabled");
    });
    boardEl.classList.remove("ai-thinking");
  }

  function updateBoardUI() {
    state.boardCells.forEach((value, idx) => {
      const cell = cellEls[idx];
      cell.textContent = value ? value : "";
      cell.classList.toggle("x", value === "X");
      cell.classList.toggle("o", value === "O");
    });
  }

  function enableBoardInteractions(enabled) {
    cellEls.forEach((c) => {
      if (!enabled) c.setAttribute("disabled", "true");
      else c.removeAttribute("disabled");
    });
  }

  function highlightWin(line) {
    line.forEach((i) => cellEls[i].classList.add("win"));
  }

  function checkWinner(board) {
    for (const [a, b, c] of WIN_LINES) {
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], line: [a, b, c] };
      }
    }
    if (board.every(Boolean)) {
      return { winner: null, line: null, draw: true };
    }
    return null;
  }

  function resetGame() {
    state.boardCells = Array(9).fill(null);
    state.gameOver = false;
    state.currentPlayer = /** @type {"X"|"O"} */ (firstPlayerSelect.value);
    clearBoardUI();
    updateBoardUI();
    updateStatusMessage();

    // If AI goes first, trigger AI move
    if (state.mode === "ai" && state.currentPlayer === getAiMark()) {
      queueAiTurn();
    }
  }

  function updateStatusMessage(thinking = false) {
    if (state.gameOver) return;
    if (state.mode === "ai") {
      const ai = getAiMark();
      const you = state.humanMark;
      if (thinking) {
        setStatusText(`AI (${ai}) is thinking…`);
      } else {
        const turnOwner = state.currentPlayer === you ? "Your" : "AI";
        setStatusText(`${turnOwner} turn — You: ${you} • AI: ${ai}`);
      }
    } else {
      setStatusText(`Player ${state.currentPlayer}'s turn`);
    }
  }

  function handleMove(index) {
    if (state.gameOver) return;
    if (state.boardCells[index]) return; // already filled

    state.boardCells[index] = state.currentPlayer;
    updateBoardUI();

    const result = checkWinner(state.boardCells);
    if (result) {
      if (result.draw) {
        state.gameOver = true;
        setStatusText("It's a draw!");
        enableBoardInteractions(false);
        return;
      }

      if (result.winner) {
        state.gameOver = true;
        highlightWin(result.line);
        setStatusText(`${result.winner} wins!`);
        enableBoardInteractions(false);
        return;
      }
    }

    // Switch player
    state.currentPlayer = state.currentPlayer === "X" ? "O" : "X";
    updateStatusMessage();

    // If vs AI and it's AI's turn now, queue AI move
    if (state.mode === "ai" && state.currentPlayer === getAiMark()) {
      queueAiTurn();
    }
  }

  function queueAiTurn() {
    boardEl.classList.add("ai-thinking");
    enableBoardInteractions(false);
    updateStatusMessage(true);
    window.setTimeout(() => {
      const aiMoveIndex = computeBestAiMove(
        state.boardCells.slice(),
        getAiMark(),
        state.humanMark
      );
      boardEl.classList.remove("ai-thinking");
      enableBoardInteractions(true);
      if (typeof aiMoveIndex === "number") {
        handleMove(aiMoveIndex);
      }
    }, 380);
  }

  /**
   * Minimax AI with alpha-beta pruning. Unbeatable on 3x3.
   */
  function computeBestAiMove(board, aiMark, humanMark) {
    let bestScore = -Infinity;
    let bestMove = -1;

    for (let i = 0; i < board.length; i++) {
      if (board[i] != null) continue;
      board[i] = aiMark;
      const score = minimax(board, 0, false, aiMark, humanMark, -Infinity, Infinity);
      board[i] = null;
      if (score > bestScore) {
        bestScore = score;
        bestMove = i;
      }
    }
    return bestMove;
  }

  function minimax(board, depth, isMaximizing, aiMark, humanMark, alpha, beta) {
    const outcome = checkWinner(board);
    if (outcome) {
      if (outcome.draw) return 0;
      if (outcome.winner === aiMark) return 10 - depth;
      if (outcome.winner === humanMark) return depth - 10;
    }

    const currentMark = isMaximizing ? aiMark : humanMark;
    let bestScore = isMaximizing ? -Infinity : Infinity;

    for (let i = 0; i < board.length; i++) {
      if (board[i] != null) continue;
      board[i] = currentMark;
      const score = minimax(board, depth + 1, !isMaximizing, aiMark, humanMark, alpha, beta);
      board[i] = null;

      if (isMaximizing) {
        bestScore = Math.max(bestScore, score);
        alpha = Math.max(alpha, score);
      } else {
        bestScore = Math.min(bestScore, score);
        beta = Math.min(beta, score);
      }
      if (beta <= alpha) break; // prune
    }
    return bestScore;
  }

  /** Event wiring */
  cellEls.forEach((cell) => {
    cell.addEventListener("click", () => {
      const index = Number(cell.getAttribute("data-index"));
      // Prevent human clicking during AI turn
      if (state.mode === "ai" && state.currentPlayer === getAiMark()) return;
      handleMove(index);
    });
  });

  newGameBtn.addEventListener("click", () => {
    resetGame();
  });

  modeRadioEls.forEach((r) =>
    r.addEventListener("change", () => {
      const selected = modeRadioEls.find((m) => m.checked);
      state.mode = selected && selected.value === "friend" ? "friend" : "ai";
      playAsContainer.style.display = state.mode === "ai" ? "inline-flex" : "none";
      resetGame();
    })
  );

  humanMarkRadioEls.forEach((r) =>
    r.addEventListener("change", () => {
      const selected = humanMarkRadioEls.find((m) => m.checked);
      state.humanMark = selected && selected.value === "O" ? "O" : "X";
      resetGame();
    })
  );

  firstPlayerSelect.addEventListener("change", () => {
    resetGame();
  });

  /** Initialize */
  (function init() {
    playAsContainer.style.display = state.mode === "ai" ? "inline-flex" : "none";
    resetGame();
  })();
})();


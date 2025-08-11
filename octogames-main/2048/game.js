"use strict";

(function () {
  const GRID_SIZE = 4;
  const START_TILES = 2;
  const WIN_VALUE = 2048;

  /** @type {HTMLElement} */
  const tilesLayer = document.getElementById("tiles");
  /** @type {HTMLElement} */
  const overlay = document.getElementById("overlay");
  /** @type {HTMLElement} */
  const overlayMessage = document.getElementById("overlay-message");
  /** @type {HTMLElement} */
  const scoreEl = document.getElementById("score");
  /** @type {HTMLElement} */
  const bestEl = document.getElementById("best");
  /** @type {HTMLButtonElement} */
  const newGameBtn = document.getElementById("new-game");
  /** @type {HTMLButtonElement} */
  const tryAgainBtn = document.getElementById("try-again");

  const storage = {
    getBest() {
      const raw = localStorage.getItem("best-score");
      return raw ? parseInt(raw, 10) : 0;
    },
    setBest(v) {
      localStorage.setItem("best-score", String(v));
    },
  };

  /** Game state */
  let cells = createEmptyGrid(GRID_SIZE);
  let score = 0;
  let hasWon = false;
  let gameOver = false;

  function createEmptyGrid(size) {
    return Array.from({ length: size }, () => Array(size).fill(0));
  }

  function resetGame() {
    cells = createEmptyGrid(GRID_SIZE);
    score = 0;
    hasWon = false;
    gameOver = false;
    hideOverlay();
    spawnRandomTile();
    spawnRandomTile();
    render();
  }

  function spawnRandomTile() {
    const empty = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (cells[r][c] === 0) empty.push({ r, c });
      }
    }
    if (empty.length === 0) return false;
    const choice = empty[Math.floor(Math.random() * empty.length)];
    cells[choice.r][choice.c] = Math.random() < 0.9 ? 2 : 4;
    return true;
  }

  function slideAndMergeLine(line) {
    const filtered = line.filter((v) => v !== 0);
    const merged = [];
    let i = 0;
    while (i < filtered.length) {
      if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
        const newVal = filtered[i] * 2;
        merged.push(newVal);
        score += newVal;
        i += 2;
      } else {
        merged.push(filtered[i]);
        i += 1;
      }
    }
    while (merged.length < GRID_SIZE) merged.push(0);
    return merged;
  }

  function rotateGridClockwise(grid) {
    const size = grid.length;
    const rotated = createEmptyGrid(size);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        rotated[c][size - 1 - r] = grid[r][c];
      }
    }
    return rotated;
  }

  function move(direction) {
    if (gameOver) return false;
    const before = JSON.stringify(cells);
    if (direction === "left") {
      for (let r = 0; r < GRID_SIZE; r++) {
        cells[r] = slideAndMergeLine(cells[r]);
      }
    } else if (direction === "right") {
      for (let r = 0; r < GRID_SIZE; r++) {
        cells[r] = slideAndMergeLine([...cells[r]].reverse()).reverse();
      }
    } else if (direction === "up") {
      cells = rotateGridClockwise(cells);
      cells = rotateGridClockwise(cells);
      cells = rotateGridClockwise(cells);
      for (let r = 0; r < GRID_SIZE; r++) {
        cells[r] = slideAndMergeLine(cells[r]);
      }
      cells = rotateGridClockwise(cells);
    } else if (direction === "down") {
      cells = rotateGridClockwise(cells);
      for (let r = 0; r < GRID_SIZE; r++) {
        cells[r] = slideAndMergeLine(cells[r]);
      }
      cells = rotateGridClockwise(cells);
      cells = rotateGridClockwise(cells);
      cells = rotateGridClockwise(cells);
    }

    const after = JSON.stringify(cells);
    const moved = before !== after;
    if (moved) {
      if (!spawnRandomTile()) {
        // no empty space after a valid move, still check game over
      }
      checkWinLose();
      render();
    }
    return moved;
  }

  function anyMovesAvailable() {
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const v = cells[r][c];
        if (v === 0) return true;
        if (r + 1 < GRID_SIZE && cells[r + 1][c] === v) return true;
        if (c + 1 < GRID_SIZE && cells[r][c + 1] === v) return true;
      }
    }
    return false;
  }

  function checkWinLose() {
    if (!hasWon) {
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          if (cells[r][c] >= WIN_VALUE) {
            hasWon = true;
            showOverlay("You win! 🎉");
            updateBest();
            return;
          }
        }
      }
    }
    if (!anyMovesAvailable()) {
      gameOver = true;
      showOverlay("Game Over!");
      updateBest();
    }
  }

  function updateBest() {
    const best = storage.getBest();
    if (score > best) storage.setBest(score);
  }

  function showOverlay(message) {
    overlayMessage.textContent = message;
    overlay.classList.remove("hidden");
    // Submit score to shared leaderboard
    try {
      const user = window.Octo?.getUser();
      const name = user?.name || "Player";
      window.Octo?.pushScore("2048", { name, score });
    } catch {}
  }
  function hideOverlay() {
    overlay.classList.add("hidden");
  }

  function render() {
    // scores
    scoreEl.textContent = String(score);
    bestEl.textContent = String(Math.max(storage.getBest(), score));

    // tiles
    tilesLayer.innerHTML = "";
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const v = cells[r][c];
        if (v === 0) continue;
        const tile = document.createElement("div");
        tile.className = "tile";
        tile.dataset.value = String(v);
        tile.textContent = String(v);
        tile.style.gridRowStart = String(r + 1);
        tile.style.gridColumnStart = String(c + 1);
        tilesLayer.appendChild(tile);
      }
    }
  }

  // Input handling: keyboard
  window.addEventListener("keydown", (e) => {
    const key = e.key;
    const mapping = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down",
      a: "left",
      d: "right",
      w: "up",
      s: "down",
    };
    const dir = mapping[key];
    if (!dir) return;
    e.preventDefault();
    move(dir);
  });

  // Input handling: touch swipe
  let touchStartX = 0;
  let touchStartY = 0;
  let touchActive = false;
  const boardWrapper = document.querySelector(".board-wrapper");
  boardWrapper.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    touchActive = true;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  boardWrapper.addEventListener("touchend", (e) => {
    if (!touchActive) return;
    touchActive = false;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < 20) return; // ignore tiny swipes
    if (absX > absY) {
      move(dx > 0 ? "right" : "left");
    } else {
      move(dy > 0 ? "down" : "up");
    }
  }, { passive: true });

  // Buttons
  newGameBtn.addEventListener("click", resetGame);
  tryAgainBtn.addEventListener("click", resetGame);

  // Start
  resetGame();
})();


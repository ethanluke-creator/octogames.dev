// Simple Colour Crush clone (vanilla JS)

(function () {
  const width = 8;
  const boardSize = width * width;
  const candyColors = ["red", "yellow", "orange", "purple", "green", "blue"];

  const board = document.getElementById("board");
  const scoreEl = document.getElementById("score");
  const levelEl = document.getElementById("level");
  const movesEl = document.getElementById("moves");
  const targetEl = document.getElementById("target");
  const resetBtn = document.getElementById("reset");
  const musicBtn = document.getElementById("music");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlaySub = document.getElementById("overlay-sub");
  const overlayAction = document.getElementById("overlay-action");

  /** @type {HTMLDivElement[]} */
  let squares = [];
  let score = 0;
  let tickTimer = null;

  // WebAudio music state
  let audioCtx = null;
  let mainGain = null;
  let isMusicOn = false;
  let nodes = [];

  let colorBeingDragged = null;
  let colorBeingReplaced = null;
  let squareIdBeingDragged = null;
  let squareIdBeingReplaced = null;

  // Level state
  let level = 1;
  let movesLeft = 20;
  let targetScore = 120;

  function updateScoreDisplay() {
    scoreEl.textContent = String(score);
  }

  function updateHud() {
    levelEl && (levelEl.textContent = String(level));
    movesEl && (movesEl.textContent = String(movesLeft));
    targetEl && (targetEl.textContent = String(targetScore));
  }

  function randomColor() {
    return candyColors[Math.floor(Math.random() * candyColors.length)];
  }

  function setCandyColorAt(index, color) {
    const el = squares[index];
    // Remove previous color classes
    el.classList.remove("red", "yellow", "orange", "purple", "green", "blue", "blank");
    el.classList.add("colour");
    if (color === "blank") {
      el.classList.add("blank");
    } else {
      el.classList.add(color);
    }
    el.dataset.colour = color;
  }

  function getCandyColorAt(index) {
    return squares[index].dataset.colour;
  }

  function createBoard() {
    // Clear previous
    board.innerHTML = "";
    squares = [];

    for (let i = 0; i < boardSize; i++) {
      const square = document.createElement("div");
      square.setAttribute("draggable", "true");
      square.setAttribute("role", "gridcell");
      square.setAttribute("aria-label", `Cell ${i + 1}`);
      square.className = "colour";
      square.id = String(i);
      board.appendChild(square);
      squares.push(square);
    }

    // Initialize colors
    for (let i = 0; i < boardSize; i++) {
      setCandyColorAt(i, randomColor());
    }

    // Avoid any initial matches to make the start feel intentional
    clearAllMatches();

    // Add DnD listeners
    squares.forEach((sq) => {
      sq.addEventListener("dragstart", dragStart);
      sq.addEventListener("dragover", dragOver);
      sq.addEventListener("dragenter", dragEnter);
      sq.addEventListener("drop", dragDrop);
      sq.addEventListener("dragend", dragEnd);
    });
  }

  function dragStart(e) {
    colorBeingDragged = this.dataset.colour;
    squareIdBeingDragged = Number(this.id);
    this.classList.add("dragging");
  }

  function dragOver(e) {
    e.preventDefault();
  }

  function dragEnter(e) {
    e.preventDefault();
  }

  function dragDrop(e) {
    colorBeingReplaced = this.dataset.colour;
    squareIdBeingReplaced = Number(this.id);
  }

  function isAdjacent(from, to) {
    const diff = Math.abs(from - to);
    if (diff === 8) return true; // vertical neighbor
    if (diff === 1) {
      // must be in the same row
      return Math.floor(from / width) === Math.floor(to / width);
    }
    return false;
  }

  function dragEnd() {
    this.classList.remove("dragging");

    if (squareIdBeingReplaced === null || squareIdBeingDragged === null) {
      resetDragVars();
      return;
    }

    const validMove = isAdjacent(squareIdBeingDragged, squareIdBeingReplaced);
    if (!validMove) {
      resetDragVars();
      return;
    }

    // Perform swap
    setCandyColorAt(squareIdBeingDragged, colorBeingReplaced);
    setCandyColorAt(squareIdBeingReplaced, colorBeingDragged);

    const anyMatches = checkAndCrushAll();
    if (!anyMatches) {
      // Revert if no matches created
      setCandyColorAt(squareIdBeingDragged, colorBeingDragged);
      setCandyColorAt(squareIdBeingReplaced, colorBeingReplaced);
    } else {
      movesLeft = Math.max(0, movesLeft - 1);
      updateHud();
      checkWinLose();
    }

    resetDragVars();
  }

  function resetDragVars() {
    colorBeingDragged = null;
    colorBeingReplaced = null;
    squareIdBeingDragged = null;
    squareIdBeingReplaced = null;
  }

  // Match detection helpers (overridden below for specials placement)

  function checkRowForFour() {
    let found = false;
    for (let i = 0; i < boardSize; i++) {
      if (i % width > width - 4) continue;
      const colorToCheck = getCandyColorAt(i);
      if (colorToCheck === "blank") continue;
      const row = [i, i + 1, i + 2, i + 3];
      if (row.every((idx) => getCandyColorAt(idx) === colorToCheck)) {
        row.forEach((idx) => setCandyColorAt(idx, "blank"));
        score += 4;
        found = true;
        playSfx(700, 0.12);
      }
    }
    return found;
  }

  function checkColumnForFour() {
    let found = false;
    for (let i = 0; i < boardSize - 3 * width; i++) {
      const colorToCheck = getCandyColorAt(i);
      if (colorToCheck === "blank") continue;
      const col = [i, i + width, i + 2 * width, i + 3 * width];
      if (col.every((idx) => getCandyColorAt(idx) === colorToCheck)) {
        col.forEach((idx) => setCandyColorAt(idx, "blank"));
        score += 4;
        found = true;
        playSfx(700, 0.12);
      }
    }
    return found;
  }

  function checkRowForFive() {
    let found = false;
    for (let i = 0; i < boardSize; i++) {
      if (i % width > width - 5) continue; // avoid wrapping
      const colorToCheck = getCandyColorAt(i);
      if (colorToCheck === "blank") continue;
      const row = [i, i + 1, i + 2, i + 3, i + 4];
      if (row.every((idx) => getCandyColorAt(idx) === colorToCheck)) {
        row.forEach((idx) => setCandyColorAt(idx, "blank"));
        score += 5;
        found = true;
        playSfx(900, 0.14);
      }
    }
    return found;
  }

  function checkColumnForFive() {
    let found = false;
    for (let i = 0; i < boardSize - 4 * width; i++) {
      const colorToCheck = getCandyColorAt(i);
      if (colorToCheck === "blank") continue;
      const col = [i, i + width, i + 2 * width, i + 3 * width, i + 4 * width];
      if (col.every((idx) => getCandyColorAt(idx) === colorToCheck)) {
        col.forEach((idx) => setCandyColorAt(idx, "blank"));
        score += 5;
        found = true;
        playSfx(900, 0.14);
      }
    }
    return found;
  }

  function checkRowForThree() {
    let found = false;
    for (let i = 0; i < boardSize; i++) {
      if (i % width > width - 3) continue;
      const colorToCheck = getCandyColorAt(i);
      if (colorToCheck === "blank") continue;
      const row = [i, i + 1, i + 2];
      if (row.every((idx) => getCandyColorAt(idx) === colorToCheck)) {
        row.forEach((idx) => setCandyColorAt(idx, "blank"));
        score += 3;
        found = true;
        playSfx(560, 0.08);
      }
    }
    return found;
  }

  function checkColumnForThree() {
    let found = false;
    for (let i = 0; i < boardSize - 2 * width; i++) {
      const colorToCheck = getCandyColorAt(i);
      if (colorToCheck === "blank") continue;
      const col = [i, i + width, i + 2 * width];
      if (col.every((idx) => getCandyColorAt(idx) === colorToCheck)) {
        col.forEach((idx) => setCandyColorAt(idx, "blank"));
        score += 3;
        found = true;
        playSfx(560, 0.08);
      }
    }
    return found;
  }

  function clearAllMatches() {
    // Run through until there are no matches; used only for initial board.
    let changed = false;
    do {
      changed = false;
      if (checkRowForFive() | checkColumnForFive()) changed = true; // bitwise OR to ensure both run
      if (checkRowForFour() | checkColumnForFour()) changed = true;
      if (checkRowForThree() | checkColumnForThree()) changed = true;
      if (changed) moveDown();
    } while (changed);
    // Initial score changes would be odd; reset to zero after cleaning initial board.
    score = 0;
    updateScoreDisplay();
  }

  function checkAndCrushAll() {
    let any = false;
    if (checkRowForFive()) any = true;
    if (checkColumnForFive()) any = true;
    if (checkRowForFour()) any = true;
    if (checkColumnForFour()) any = true;
    if (checkRowForThree()) any = true;
    if (checkColumnForThree()) any = true;
    if (any) updateScoreDisplay();
    return any;
  }

  function moveDown() {
    // Let candies fall into blanks
    for (let i = boardSize - width - 1; i >= 0; i--) {
      const below = i + width;
      if (getCandyColorAt(below) === "blank") {
        setCandyColorAt(below, getCandyColorAt(i));
        setCandyColorAt(i, "blank");
      }
    }

    // New candies for top row
    for (let i = 0; i < width; i++) {
      if (getCandyColorAt(i) === "blank") {
        setCandyColorAt(i, randomColor());
      }
    }
  }

  function gameTick() {
    moveDown();
    const crushed = checkAndCrushAll();
    if (crushed) {
      playSfx(600, 0.08);
    }
  }

  function startGameLoop() {
    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(gameTick, 120);
  }

  function resetGame() {
    if (tickTimer) clearInterval(tickTimer);
    score = 0;
    updateScoreDisplay();
    createBoard();
    startGameLoop();
    level = 1;
    movesLeft = 20;
    targetScore = 120;
    updateHud();
    hideOverlay();
  }

  resetBtn.addEventListener("click", resetGame);

  // ---- Music (WebAudio) ----
  function ensureAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      mainGain = audioCtx.createGain();
      mainGain.gain.value = 0.14; // comfortable background level
      mainGain.connect(audioCtx.destination);
    }
  }

  function createTone(freq, type = "sine", gainValue = 0.12) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainValue;
    osc.connect(gain).connect(mainGain);
    return { osc, gain };
  }

  function scheduleArp(startTime) {
    // Simple 4-chord progression arpeggio
    // Chords in Hz (A minor feel): Am, F, C, G
    const chords = [
      [220, 261.63, 329.63],
      [174.61, 220.0, 261.63],
      [196.0, 246.94, 329.63],
      [196.0, 246.94, 392.0],
    ];
    const step = 0.3; // seconds per note
    let t = startTime;

    chords.forEach((chord) => {
      chord.forEach((f) => {
        const { osc, gain } = createTone(f, "triangle", 0.06);
        osc.start(t);
        // short envelope
        gain.gain.setValueAtTime(0.0, t);
        gain.gain.linearRampToValueAtTime(0.08, t + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, t + step);
        osc.stop(t + step + 0.02);
        nodes.push(osc, gain);
      });
      t += step;
    });
    return t;
  }

  function scheduleBass(startTime) {
    // Simple bass on root notes, sidechained feel by envelope
    const roots = [220, 174.61, 196.0, 196.0];
    const step = 1.2; // per chord
    let t = startTime;
    roots.forEach((f) => {
      const { osc, gain } = createTone(f / 2, "sawtooth", 0.06);
      osc.start(t);
      gain.gain.setValueAtTime(0.0, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + step);
      osc.stop(t + step + 0.05);
      nodes.push(osc, gain);
      t += step;
    });
    return t;
  }

  function playLoop() {
    ensureAudio();
    const start = audioCtx.currentTime + 0.05;
    const end1 = scheduleArp(start);
    const end2 = scheduleBass(start);
    const loopEnd = Math.max(end1, end2);

    // Reschedule next loop slightly before this ends
    if (isMusicOn) {
      setTimeout(() => {
        if (isMusicOn) playLoop();
      }, (loopEnd - audioCtx.currentTime - 0.1) * 1000);
    }
  }

  function stopAllNodes() {
    nodes.forEach((n) => {
      try {
        if (n.stop) n.stop(0);
        if (n.disconnect) n.disconnect();
      } catch {}
    });
    nodes = [];
  }

  function toggleMusic() {
    if (!isMusicOn) {
      ensureAudio();
      // resume for iOS/Safari
      audioCtx.resume && audioCtx.resume();
      isMusicOn = true;
      musicBtn.setAttribute("aria-pressed", "true");
      musicBtn.textContent = "Music: On";
      playLoop();
    } else {
      isMusicOn = false;
      musicBtn.setAttribute("aria-pressed", "false");
      musicBtn.textContent = "Music: Off";
      stopAllNodes();
    }
  }

  musicBtn.addEventListener("click", toggleMusic);

  // ---- SFX ----
  function playSfx(freq = 600, duration = 0.12) {
    if (!audioCtx) return; // play only after user enabled audio (music)
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(mainGain || audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // ---- Leveling ----
  function showOverlay(title, sub, actionLabel = "Continue") {
    if (!overlay) return;
    overlayTitle.textContent = title;
    overlaySub.textContent = sub;
    overlayAction.textContent = actionLabel;
    overlay.removeAttribute("hidden");
  }
  function hideOverlay() {
    if (!overlay) return;
    overlay.setAttribute("hidden", "");
  }
  function nextLevel() {
    level += 1;
    targetScore = Math.round(targetScore * 1.35);
    movesLeft = Math.max(14, Math.round(movesLeft * 0.95) + 5);
    updateHud();
  }
  function checkWinLose() {
    if (score >= targetScore) {
      showOverlay("Level Complete!", `You reached ${score} / ${targetScore}.`, "Next Level");
      clearInterval(tickTimer);
      try {
        const user = window.Octo?.getUser();
        const name = user?.name || "Player";
        window.Octo?.pushScore("candy-crush", { name, score });
      } catch {}
    } else if (movesLeft <= 0) {
      showOverlay("Out of Moves", `You scored ${score}. Target was ${targetScore}.`, "Retry");
      clearInterval(tickTimer);
      try {
        const user = window.Octo?.getUser();
        const name = user?.name || "Player";
        window.Octo?.pushScore("candy-crush", { name, score });
      } catch {}
    }
  }
  if (overlayAction) {
    overlayAction.addEventListener("click", () => {
      if (score >= targetScore) {
        hideOverlay();
        nextLevel();
        createBoard();
        startGameLoop();
      } else {
        // Retry
        hideOverlay();
        score = 0;
        movesLeft = 20;
        targetScore = 120;
        updateScoreDisplay();
        updateHud();
        createBoard();
        startGameLoop();
      }
    });
  }

  // Init
  createBoard();
  updateHud();
  startGameLoop();
})();


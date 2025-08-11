/*
  Deal or No Deal - Vanilla JS implementation
  - 26 cases, classic prize ladder
  - Banker offers after rounds: 6, 5, 4, 3, 2, 1, 1, 1...
  - Offer formula uses mean of remaining with a risk factor that grows by rounds
*/

(function () {
  const PRIZES = [
    0.01, 1, 5, 10, 25, 50, 75, 100, 200, 300, 400,
    500, 750, 1000, 5000, 10000, 25000, 50000, 75000,
    100000, 200000, 300000, 400000, 500000, 750000, 1000000
  ];

  // Rounds configuration: cases to open before each offer
  const ROUNDS = [6, 5, 4, 3, 2, 1, 1, 1, 1, 1];

  // State
  let shuffledPrizes = [];
  let playerCaseIndex = null; // 0-based index into cases
  let openedCaseIndices = new Set();
  let roundIndex = 0; // which round we are in
  let remainingToOpenThisRound = ROUNDS[0];
  let currentOffer = null;
  let acceptedDeal = null;

  // DOM elements
  const casesGrid = document.getElementById('casesGrid');
  const leftAmounts = document.getElementById('leftAmounts');
  const rightAmounts = document.getElementById('rightAmounts');
  const playerCaseDisplay = document.getElementById('playerCaseDisplay');
  const roundDisplay = document.getElementById('roundDisplay');
  const toOpenDisplay = document.getElementById('toOpenDisplay');
  const newGameBtn = document.getElementById('newGameBtn');
  const hintEl = document.getElementById('hint');

  const offerModal = document.getElementById('offerModal');
  const offerValueEl = document.getElementById('offerValue');
  const dealBtn = document.getElementById('dealBtn');
  const noDealBtn = document.getElementById('noDealBtn');

  const endModal = document.getElementById('endModal');
  const finalDealEl = document.getElementById('finalDeal');
  const finalCaseEl = document.getElementById('finalCase');
  const restartBtn = document.getElementById('restartBtn');
  const revealBtn = document.getElementById('revealBtn');

  // Utilities
  const currency = (n) => `$${n.toLocaleString()}`;

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function initializeGame() {
    shuffledPrizes = shuffle(PRIZES);
    playerCaseIndex = null;
    openedCaseIndices = new Set();
    roundIndex = 0;
    remainingToOpenThisRound = ROUNDS[0];
    currentOffer = null;
    acceptedDeal = null;

    renderMoneyBoards();
    renderCases();
    playerCaseDisplay.textContent = '—';
    roundDisplay.textContent = '1';
    toOpenDisplay.textContent = String(remainingToOpenThisRound);
    hintEl.textContent = 'Pick your case';
    hideModal(offerModal);
    hideModal(endModal);
  }

  function renderMoneyBoards() {
    const amounts = [...PRIZES];
    const half = Math.ceil(amounts.length / 2);
    const left = amounts.slice(0, half);
    const right = amounts.slice(half);
    leftAmounts.innerHTML = left.map((v) => renderAmountItem(v)).join('');
    rightAmounts.innerHTML = right.map((v) => renderAmountItem(v)).join('');
  }

  function renderAmountItem(value) {
    const stillInPlay = !shuffledPrizes
      .map((p, idx) => ({ p, idx }))
      .filter(({ idx }) => openedCaseIndices.has(idx))
      .map(({ p }) => p)
      .includes(value);
    const classNames = ['amount-item'];
    if (stillInPlay) classNames.push('alive');
    return `<li class="${classNames.join(' ')}"><span>${currency(value)}</span></li>`;
  }

  function renderCases() {
    const total = shuffledPrizes.length;
    casesGrid.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const isOpened = openedCaseIndices.has(i);
      const isPlayer = playerCaseIndex === i;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `case${isOpened ? ' opened' : ''}${isPlayer ? ' player' : ''}`;
      btn.disabled = isOpened || (playerCaseIndex === null ? false : false);
      btn.dataset.index = String(i);
      btn.setAttribute('aria-label', `Case ${i + 1}`);
      btn.innerHTML = `<div class="inner">${i + 1}</div>`;

      btn.addEventListener('click', onCaseClick);
      casesGrid.appendChild(btn);
    }
    updateCaseButtonsState();
  }

  function updateCaseButtonsState() {
    const buttons = casesGrid.querySelectorAll('.case');
    buttons.forEach((btn) => {
      const idx = Number(btn.dataset.index);
      const isOpened = openedCaseIndices.has(idx);
      const isPlayer = playerCaseIndex === idx;
      if (isOpened) {
        btn.classList.add('opened');
        btn.disabled = true;
      } else if (playerCaseIndex === null) {
        // First selection: choose player's case
        btn.disabled = false;
      } else if (isPlayer) {
        btn.classList.add('player');
        btn.disabled = true;
      } else if (remainingToOpenThisRound > 0) {
        btn.disabled = false;
      } else {
        btn.disabled = true;
      }
    });
  }

  function onCaseClick(e) {
    const idx = Number(e.currentTarget.dataset.index);
    if (playerCaseIndex === null) {
      playerCaseIndex = idx;
      hintEl.textContent = 'Open cases';
      playerCaseDisplay.textContent = String(idx + 1);
      updateCaseButtonsState();
      return;
    }

    if (openedCaseIndices.has(idx) || idx === playerCaseIndex) return;

    openCase(idx);
  }

  function openCase(idx) {
    openedCaseIndices.add(idx);
    const value = shuffledPrizes[idx];
    const btn = casesGrid.querySelector(`.case[data-index="${idx}"]`);
    if (btn) {
      btn.classList.add('opened');
      btn.innerHTML = `<div class="inner">${currency(value)}</div>`;
      btn.disabled = true;
    }

    renderMoneyBoards();

    remainingToOpenThisRound -= 1;
    if (remainingToOpenThisRound < 0) remainingToOpenThisRound = 0;
    toOpenDisplay.textContent = String(remainingToOpenThisRound);

    const remainingClosed = getRemainingClosedCaseIndices();
    if (remainingClosed.length === 0) {
      // Only your case remains – end game without deal
      finalizeGame();
      return;
    }
    if (remainingClosed.length === 1 && playerCaseIndex !== null) {
      // End game with final reveal if no deal
      triggerFinalOfferOrReveal();
      return;
    }

    if (remainingToOpenThisRound === 0) {
      showOffer();
    }

    updateCaseButtonsState();
  }

  function getRemainingClosedCaseIndices() {
    const result = [];
    for (let i = 0; i < shuffledPrizes.length; i++) {
      if (i === playerCaseIndex) continue;
      if (!openedCaseIndices.has(i)) result.push(i);
    }
    return result;
  }

  function computeOffer() {
    const remaining = [];
    for (let i = 0; i < shuffledPrizes.length; i++) {
      if (openedCaseIndices.has(i)) continue;
      remaining.push(shuffledPrizes[i]);
    }
    const mean = remaining.reduce((a, b) => a + b, 0) / remaining.length;
    const riskFactor = Math.min(0.9, 0.3 + roundIndex * 0.08);
    const variance = remaining.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / remaining.length;
    const stdDev = Math.sqrt(variance);
    // Banker usually offers below mean early, approaches mean later
    const adjustment = Math.max(0.6, 1 - (stdDev / (mean + 1)) * 0.5);
    const offer = Math.round(mean * riskFactor * adjustment);
    return Math.max(1, offer);
  }

  function showOffer() {
    currentOffer = computeOffer();
    offerValueEl.textContent = currency(currentOffer);
    showModal(offerModal);
  }

  function proceedAfterOffer(noDeal) {
    hideModal(offerModal);
    if (noDeal) {
      // next round
      roundIndex += 1;
      const nextOpen = ROUNDS[Math.min(roundIndex, ROUNDS.length - 1)];
      remainingToOpenThisRound = nextOpen;
      roundDisplay.textContent = String(Math.min(roundIndex + 1, ROUNDS.length));
      toOpenDisplay.textContent = String(remainingToOpenThisRound);
      hintEl.textContent = 'Open cases';
      updateCaseButtonsState();
    } else {
      // Deal taken
      acceptedDeal = currentOffer;
      finalizeGame();
    }
  }

  function triggerFinalOfferOrReveal() {
    // When only your case and one more remain, offer again (classic show) then reveal
    if (remainingToOpenThisRound !== 0) {
      remainingToOpenThisRound = 0;
      toOpenDisplay.textContent = '0';
    }
    showOffer();
  }

  function finalizeGame() {
    const playerCaseValue = shuffledPrizes[playerCaseIndex];
    finalDealEl.textContent = acceptedDeal ? currency(acceptedDeal) : '—';
    finalCaseEl.textContent = currency(playerCaseValue);
    showModal(endModal);
    try {
      const user = window.Octo?.getUser();
      const name = user?.name || 'Player';
      const finalScore = acceptedDeal ?? playerCaseValue;
      window.Octo?.pushScore('deal-or-no-deal', { name, score: Math.round(finalScore) });
    } catch {}
  }

  function revealPlayerCase() {
    const btn = casesGrid.querySelector(`.case[data-index="${playerCaseIndex}"]`);
    if (btn) {
      btn.classList.add('opened');
      btn.innerHTML = `<div class="inner">${currency(shuffledPrizes[playerCaseIndex])}</div>`;
    }
  }

  // Modal helpers
  function showModal(el) { el.classList.remove('hidden'); }
  function hideModal(el) { el.classList.add('hidden'); }

  // Event listeners
  newGameBtn.addEventListener('click', initializeGame);
  dealBtn.addEventListener('click', () => proceedAfterOffer(false));
  noDealBtn.addEventListener('click', () => proceedAfterOffer(true));
  restartBtn.addEventListener('click', () => {
    hideModal(endModal);
    initializeGame();
  });
  revealBtn.addEventListener('click', () => {
    revealPlayerCase();
    revealBtn.disabled = true;
  });

  // Start
  initializeGame();
})();


(() => {
  "use strict";

  let games = [];

  const gamesGrid = document.getElementById("gamesGrid");
  const lbGameSelect = document.getElementById("lbGameSelect");
  const leaderboardEl = document.getElementById("leaderboard");
  const currentUserEl = document.getElementById("currentUser");
  const loginBtn = document.getElementById("loginBtn");
  const loginModal = document.getElementById("loginModal");
  const nameInput = document.getElementById("nameInput");
  const saveNameBtn = document.getElementById("saveNameBtn");
  const cancelLoginBtn = document.getElementById("cancelLoginBtn");
  
  // Overall Scoreboard elements
  const scoreboardBtn = document.getElementById("scoreboardBtn");
  const scoreboardModal = document.getElementById("scoreboardModal");
  const twitterInput = document.getElementById("twitterInput");
  const generateCardBtn = document.getElementById("generateCardBtn");
  const downloadCardBtn = document.getElementById("downloadCardBtn");
  const closeScoreboardBtn = document.getElementById("closeScoreboardBtn");
  const scoreboardCard = document.getElementById("scoreboardCard");
  const cardTwitterId = document.getElementById("cardTwitterId");
  const cardScores = document.getElementById("cardScores");

  function renderUser(){
    const u = window.Octo?.getUser();
    currentUserEl.textContent = u?.name ? u.name : "Guest";
    loginBtn.textContent = u?.name ? "Change" : "Login";
  }

  function openLogin(){
    const u = window.Octo?.getUser();
    nameInput.value = u?.name || "";
    loginModal.classList.remove("hidden");
    nameInput.focus();
  }
  function closeLogin(){ loginModal.classList.add("hidden"); }

  function saveName(){
    const n = (nameInput.value || "").trim();
    if (!n) return; // keep it simple
    window.Octo?.setUser({ name: n });
    closeLogin();
    renderUser();
  }

  // Overall Scoreboard functions
  function openScoreboard(){
    scoreboardCard.classList.add("hidden");
    downloadCardBtn.classList.add("hidden");
    twitterInput.value = "";
    scoreboardModal.classList.remove("hidden");
    twitterInput.focus();
  }
  
  function closeScoreboard(){ 
    scoreboardModal.classList.add("hidden"); 
  }

  function generateScoreboardCard(){
    const twitterId = (twitterInput.value || "").trim().replace(/^@/, "");
    const user = window.Octo?.getUser();
    
    // Set Twitter ID display
    cardTwitterId.textContent = twitterId ? `@${twitterId}` : "";

    // Get all scores for all games
    const allScores = window.Octo?.getAllScores ? window.Octo.getAllScores() : {};
    const gameScores = [];
    
    games.forEach(game => {
      const gameScoreList = allScores[game.id] || [];
      let displayScore = "No scores yet";
      let displayPlayer = "";
      
      if (gameScoreList.length > 0) {
        // Get the highest score (first in the sorted list)
        const topScore = gameScoreList[0];
        displayScore = topScore.score;
        displayPlayer = topScore.name;
        
        // If current user has a score, show their score instead but with indication
        if (user?.name) {
          const userScore = gameScoreList.find(score => score.name === user.name);
          if (userScore) {
            displayScore = userScore.score;
            displayPlayer = userScore.name + (userScore.score === topScore.score ? " (Best!)" : "");
          } else {
            displayPlayer = `Best: ${topScore.name} (${topScore.score})`;
            displayScore = "Not played";
          }
        } else {
          displayPlayer = `Best: ${topScore.name}`;
        }
      }
      
      gameScores.push({
        game: game.title,
        emoji: game.emoji,
        score: displayScore,
        player: displayPlayer,
        id: game.id
      });
    });

    // Render scores in card
    cardScores.innerHTML = "";
    gameScores.forEach(score => {
      const scoreRow = document.createElement('div');
      scoreRow.className = 'score-row';
      scoreRow.innerHTML = `
        <span class="score-emoji">${score.emoji}</span>
        <div class="score-info">
          <span class="score-game">${score.game}</span>
          <span class="score-player">${score.player}</span>
        </div>
        <span class="score-value">${score.score}</span>
      `;
      cardScores.appendChild(scoreRow);
    });

    // Show card and download button
    scoreboardCard.classList.remove("hidden");
    downloadCardBtn.classList.remove("hidden");
  }

  function downloadScoreboardCard(){
    // Create a canvas to draw the card
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    // Set canvas size (taller to accommodate all games)
    canvas.width = 600;
    canvas.height = 500;
    
    // Draw background
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#1a2040');
    gradient.addColorStop(1, '#0f1526');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw border
    ctx.strokeStyle = '#6ea8ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
    
    // Set text properties
    ctx.fillStyle = '#e6eeff';
    ctx.font = 'bold 24px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    
    // Header
    ctx.fillStyle = '#6ea8ff';
    ctx.fillText('🐙 Octo Games Scoreboard', canvas.width / 2, 50);
    
    // Twitter ID
    const twitterId = cardTwitterId.textContent;
    if (twitterId) {
      ctx.fillStyle = '#a9b4d0';
      ctx.font = '16px Inter, Arial, sans-serif';
      ctx.fillText(twitterId, canvas.width / 2, 75);
    }
    
    // Player name
    const user = window.Octo?.getUser();
    ctx.fillStyle = '#e6eeff';
    ctx.font = 'bold 20px Inter, Arial, sans-serif';
    ctx.fillText(user?.name || 'Player', canvas.width / 2, 105);
    
    // Scores
    const scoreRows = cardScores.querySelectorAll('.score-row');
    let yPos = 140;
    
    if (scoreRows.length === 0) {
      ctx.fillStyle = '#a9b4d0';
      ctx.font = 'italic 16px Inter, Arial, sans-serif';
      ctx.fillText('No games available', canvas.width / 2, yPos + 40);
    } else {
      ctx.textAlign = 'left';
      ctx.font = '16px Inter, Arial, sans-serif';
      
      scoreRows.forEach((row, index) => {
        const emoji = row.querySelector('.score-emoji').textContent;
        const game = row.querySelector('.score-game').textContent;
        const player = row.querySelector('.score-player')?.textContent || '';
        const score = row.querySelector('.score-value').textContent;
        
        // Draw score row background
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fillRect(30, yPos - 5, canvas.width - 60, 35);
        
        // Draw emoji and game name
        ctx.fillStyle = '#e6eeff';
        ctx.font = '16px Inter, Arial, sans-serif';
        ctx.fillText(`${emoji} ${game}`, 50, yPos + 12);
        
        // Draw player info
        if (player) {
          ctx.fillStyle = '#a9b4d0';
          ctx.font = '12px Inter, Arial, sans-serif';
          ctx.fillText(player, 50, yPos + 26);
        }
        
        // Draw score
        ctx.fillStyle = '#6ea8ff';
        ctx.font = 'bold 16px Inter, Arial, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(score, canvas.width - 50, yPos + 18);
        
        ctx.textAlign = 'left';
        yPos += 45;
      });
    }
    
    // Footer
    ctx.fillStyle = '#a9b4d0';
    ctx.font = '14px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Play at octogames.dev', canvas.width / 2, canvas.height - 20);
    
    // Download the image
    const link = document.createElement('a');
    link.download = `octogames-scoreboard-${user?.name || 'player'}.png`;
    link.href = canvas.toDataURL();
    link.click();
  }

  function renderCards(){
    gamesGrid.innerHTML = "";
    games.forEach(g => {
      const card = document.createElement("article"); card.className = "card";
      card.innerHTML = `
        <div class="thumb">${g.emoji}</div>
        <div class="body">
          <h3 class="title">${g.title}</h3>
          <p class="desc">${g.desc}</p>
          <div class="actions">
            <a class="btn primary" href="${g.path}">Play</a>
            <button class="btn" data-lb="${g.id}">Leaderboard</button>
          </div>
        </div>
      `;
      card.querySelector('[data-lb]')?.addEventListener('click', () => {
        lbGameSelect.value = g.id;
        renderLeaderboard(g.id);
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      });
      gamesGrid.appendChild(card);
    });
  }

  function renderLbSelect(){
    lbGameSelect.innerHTML = games.map(g => `<option value="${g.id}">${g.title}</option>`).join("");
  }

  function renderLeaderboard(gameId){
    const list = window.Octo?.getScoresFor(gameId) || [];
    if (!list.length){ leaderboardEl.innerHTML = `<div class="lb-empty">No scores yet</div>`; return; }
    leaderboardEl.innerHTML = "";
    list.forEach((s, i) => {
      const row = document.createElement('div'); row.className = 'lb-row';
      const when = new Date(s.date).toLocaleDateString();
      row.innerHTML = `<span>${String(i+1).padStart(2,'0')}</span><strong>${s.name}</strong><span>${s.score}</span><span>${when}</span>`;
      leaderboardEl.appendChild(row);
    });
  }

  // Events
  loginBtn.addEventListener('click', openLogin);
  saveNameBtn.addEventListener('click', saveName);
  cancelLoginBtn.addEventListener('click', closeLogin);
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveName(); });
  lbGameSelect.addEventListener('change', () => renderLeaderboard(lbGameSelect.value));
  
  // Overall Scoreboard events
  scoreboardBtn.addEventListener('click', openScoreboard);
  generateCardBtn.addEventListener('click', generateScoreboardCard);
  downloadCardBtn.addEventListener('click', downloadScoreboardCard);
  closeScoreboardBtn.addEventListener('click', closeScoreboard);
  twitterInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') generateScoreboardCard(); });

  // Init
  renderUser();
  fetch('./games.json')
    .then(r => r.json())
    .then(data => { games = Array.isArray(data) ? data : []; })
    .catch(() => { games = []; })
    .finally(() => {
      // Fallback: if JSON missing, seed from known folders
      if (!games.length) {
        games = [
          { id: "2048", title: "2048", path: "./2048/index.html", emoji: "🧩", desc: "Join numbers to reach 2048" },
          { id: "candy-crush", title: "Colour Crush", path: "./candy crush/index.html", emoji: "🍬", desc: "Match 3+ colours" },
          { id: "deal-or-no-deal", title: "Deal or No Deal", path: "./deal-or-no-deal/index.html", emoji: "💼", desc: "Take the deal?" },
          { id: "piano", title: "Web Piano", path: "./piano/index.html", emoji: "🎹", desc: "Playable synth piano" },
          { id: "pure-web-runner", title: "Octo Runner", path: "./pure-web-runner/index.html", emoji: "🏃", desc: "3‑lane endless runner" },
          { id: "tic-tac-toe", title: "Tic Tac Toe", path: "./TIC-TAC-TOE/index.html", emoji: "❌⭕", desc: "Unbeatable AI" },
        ];
      }
      renderCards();
      renderLbSelect();
      if (games.length) renderLeaderboard(games[0].id);
    });
})();


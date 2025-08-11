// Pure Web Orange Octo Runner
// Canvas 2D, simple endless 3-lane runner

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// UI elements
const overlay = document.getElementById('overlay');
const menuCard = document.getElementById('menuCard');
const playerNameInput = document.getElementById('playerName');
const startBtn = document.getElementById('startBtn');
const leaderboardBtn = document.getElementById('leaderboardBtn');
const bestLabel = document.getElementById('bestLabel');

const gameOverCard = document.getElementById('gameOverCard');
const summary = document.getElementById('summary');
const retryBtn = document.getElementById('retryBtn');
const goMenuBtn = document.getElementById('goMenuBtn');
const goLeaderboardBtn = document.getElementById('goLeaderboardBtn');

const leaderboardCard = document.getElementById('leaderboardCard');
const scoresEl = document.getElementById('scores');
const lbBackBtn = document.getElementById('lbBackBtn');
const lbClearBtn = document.getElementById('lbClearBtn');

// Storage helpers
const KEY_NAME = 'octo_web_name_v1';
const KEY_SCORES = 'octo_web_scores_v1';

const getName = () => (localStorage.getItem(KEY_NAME) || '').trim();
const setName = (n) => localStorage.setItem(KEY_NAME, (n || 'Player').trim());
const getScores = () => {
  try {
    const arr = JSON.parse(localStorage.getItem(KEY_SCORES) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
};
const pushScore = (entry) => {
  const list = getScores();
  list.push({ ...entry, date: Date.now() });
  list.sort((a,b) => (b.score-a.score) || (b.distance-a.distance) || (a.date-b.date));
  const top = list.slice(0, 10);
  localStorage.setItem(KEY_SCORES, JSON.stringify(top));
  return top;
};
const clearScores = () => localStorage.removeItem(KEY_SCORES);

// Layout
const W = canvas.width; // 480
const H = canvas.height; // 800
const lanesX = [W/6, W/2, (5*W)/6];
const groundY = H - 120;

// Game state
let running = false;
let speed = 400; // px/sec vertical
let maxSpeed = 900;
let distance = 0;
let score = 0;
let spawnTimer = 0;
let lastTime = 0;
let player = { x: lanesX[1], y: groundY-60, lane: 1, vy: 0, jumping: false, sliding: false };
const obstacles = [];
const coins = [];

// Input
let touchStart = null;
const onPointerDown = (e) => {
  touchStart = { x: e.clientX, y: e.clientY };
};
const onPointerUp = (e) => {
  if (!touchStart) return; const dx = e.clientX - touchStart.x; const dy = e.clientY - touchStart.y; touchStart = null;
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 20) {
    moveLane(dx < 0 ? -1 : 1);
  } else if (dy < -20) jump(); else if (dy > 20) slide();
};

function moveLane(dir){
  const newLane = Math.max(0, Math.min(2, player.lane + dir));
  if (newLane !== player.lane) {
    player.lane = newLane;
  }
}
function jump(){ if (player.jumping || player.sliding) return; player.jumping = true; player.vy = -800; }
function slide(){ if (player.jumping || player.sliding) return; player.sliding = true; setTimeout(()=>player.sliding=false, 350); }

// Drawing helpers
function clear(){ ctx.clearRect(0,0,W,H); }
function drawBackground(){
  ctx.fillStyle = '#0b0f1a'; ctx.fillRect(0,0,W,H);
  // lanes
  ctx.fillStyle = 'rgba(24,34,52,0.35)';
  const laneW = W/3 - 10; const laneH = H;
  [0,1,2].forEach(i=>{ ctx.fillRect((W/3)*i + (W/6 - laneW/2), 0, laneW, laneH); });
  // stars
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for(let i=0;i<50;i++){ const x=(i*97)%W; const y=(i*53)%H; ctx.fillRect(x,y,2,2); }
}
function drawOcto(x,y){
  // head
  ctx.fillStyle = '#ff6f00'; ctx.beginPath(); ctx.arc(x, y, 36, 0, Math.PI*2); ctx.fill();
  // eyes
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x-12, y-4, 8, 0, Math.PI*2); ctx.arc(x+12, y-4, 8, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x-12, y-4, 3, 0, Math.PI*2); ctx.arc(x+12, y-4, 3, 0, Math.PI*2); ctx.fill();
  // mouth
  ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y+12, 8, 0, Math.PI*2); ctx.stroke();
  // tentacles
  ctx.fillStyle = '#ff8f2d'; for(let i=0;i<4;i++){ ctx.fillRect(x-24 + i*12, y+22, 10, 20); }
}

function drawObstacle(x,y){ ctx.fillStyle = '#334b89'; ctx.fillRect(x-55, y-40, 110, 80); }
function drawCoin(x,y){ ctx.fillStyle = '#ffc107'; ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI*2); ctx.fill(); ctx.strokeStyle='#ffe082'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI*2); ctx.stroke(); }

function spawn(){
  const lane = Math.floor(Math.random()*3);
  const x = lanesX[lane];
  const y = -50;
  if (Math.random() < 0.7) obstacles.push({ x, y });
  else coins.push({ x, y });
}

function reset(){
  running = true; speed = 400; maxSpeed = 900; distance = 0; score = 0; spawnTimer = 0; lastTime = performance.now();
  player = { x: lanesX[1], y: groundY-60, lane: 1, vy: 0, jumping: false, sliding: false };
  obstacles.length = 0; coins.length = 0;
}

function update(dt){
  // speed scaling
  distance += (speed * dt) / 1000; speed = Math.min(maxSpeed, 400 + distance * 0.25);
  spawnTimer += dt; const interval = Math.max(350, 700 - distance*0.2); if (spawnTimer >= interval){ spawnTimer = 0; spawn(); }

  // player movement
  const targetX = lanesX[player.lane]; player.x += (targetX - player.x) * 0.22;
  if (player.jumping){ player.vy += 1800 * dt/1000; player.y += player.vy * dt/1000; if (player.y >= groundY-60) { player.y = groundY-60; player.jumping = false; player.vy = 0; } }

  // move entities
  const vy = speed * dt/1000;
  obstacles.forEach(o => o.y += vy);
  coins.forEach(c => c.y += vy);

  // cleanup
  for (let i=obstacles.length-1;i>=0;i--) if (obstacles[i].y > H+60) obstacles.splice(i,1);
  for (let i=coins.length-1;i>=0;i--) if (coins[i].y > H+60) coins.splice(i,1);

  // collisions (circle-rect simple)
  for (let i=0;i<obstacles.length;i++){
    const o = obstacles[i]; if (Math.abs(o.x - player.x) < 55 && Math.abs(o.y - player.y) < 50 && !player.sliding) return gameOver();
  }
  for (let i=coins.length-1;i>=0;i--){ const c = coins[i]; if (Math.hypot(c.x-player.x, c.y-player.y) < 36){ coins.splice(i,1); score += 10; } }
}

function render(){
  clear(); drawBackground();
  obstacles.forEach(o => drawObstacle(o.x, o.y));
  coins.forEach(c => drawCoin(c.x, c.y));
  drawOcto(player.x, player.y);
  // HUD
  ctx.fillStyle = '#9fb3ff'; ctx.font = 'bold 18px Inter'; ctx.fillText(`Score: ${score}`, 16, 28);
  ctx.fillText(`Dist: ${Math.floor(distance)}m`, 16, 50);
}

function loop(t){ if (!running) return; const dt = t - lastTime; lastTime = t; update(dt); render(); requestAnimationFrame(loop); }

function gameOver(){
  running = false;
  const name = (playerNameInput.value || getName() || 'Player').trim(); setName(name);
  const top = pushScore({ name, score, distance });
  try {
    window.Octo?.pushScore('pure-web-runner', { name, score, meta: { distance: Math.floor(distance) } });
  } catch {}
  summary.textContent = `Score: ${score} • Distance: ${Math.floor(distance)}m`;
  overlay.classList.remove('hidden');
  menuCard.classList.add('hidden');
  leaderboardCard.classList.add('hidden');
  gameOverCard.classList.remove('hidden');
}

// Menu and leaderboard wiring
function showMenu(){
  const best = getScores()[0];
  bestLabel.textContent = best ? `Best: ${best.name} — ${best.score} pts (${Math.floor(best.distance)}m)` : 'No high scores yet';
  playerNameInput.value = getName();
  overlay.classList.remove('hidden');
  menuCard.classList.remove('hidden');
  gameOverCard.classList.add('hidden');
  leaderboardCard.classList.add('hidden');
}

function showLeaderboard(){
  scoresEl.innerHTML = '';
  const list = getScores();
  list.forEach((s, i) => {
    const row = document.createElement('div'); row.className = 'score-row';
    row.innerHTML = `<span>${String(i+1).padStart(2,'0')}</span><strong>${s.name}</strong><span>${s.score} pts</span><span>${Math.floor(s.distance)} m</span>`;
    scoresEl.appendChild(row);
  });
  overlay.classList.remove('hidden');
  menuCard.classList.add('hidden');
  gameOverCard.classList.add('hidden');
  leaderboardCard.classList.remove('hidden');
}

startBtn.addEventListener('click', () => { setName(playerNameInput.value); overlay.classList.add('hidden'); reset(); requestAnimationFrame((t)=>{ lastTime=t; loop(t); }); });
leaderboardBtn.addEventListener('click', showLeaderboard);

retryBtn.addEventListener('click', () => { overlay.classList.add('hidden'); reset(); requestAnimationFrame((t)=>{ lastTime=t; loop(t); }); });
goMenuBtn.addEventListener('click', showMenu);
goLeaderboardBtn.addEventListener('click', showLeaderboard);

lbBackBtn.addEventListener('click', showMenu);
lbClearBtn.addEventListener('click', () => { clearScores(); showLeaderboard(); });

// Keyboard controls
window.addEventListener('keydown', (e) => {
  if (!running) return;
  if (e.key === 'ArrowLeft') moveLane(-1);
  else if (e.key === 'ArrowRight') moveLane(1);
  else if (e.key === 'ArrowUp') jump();
  else if (e.key === 'ArrowDown') slide();
});

// Touch controls
canvas.addEventListener('pointerdown', onPointerDown);
canvas.addEventListener('pointerup', onPointerUp);

// Start at menu
showMenu();


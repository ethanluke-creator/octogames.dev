// Octo Games shared utilities: login + unified leaderboard (localStorage only)
(function(){
  "use strict";

  const KEY_USER = "octo_user_v1";
  const KEY_ALL_SCORES = "octo_all_scores_v1"; // { [gameId]: Array<{name, score, meta?, date}> }

  function getUser(){
    try { return JSON.parse(localStorage.getItem(KEY_USER) || "null"); } catch { return null; }
  }
  function setUser(user){
    localStorage.setItem(KEY_USER, JSON.stringify({ name: (user?.name || "Player").trim() }));
  }

  function getAllScores(){
    try {
      const obj = JSON.parse(localStorage.getItem(KEY_ALL_SCORES) || "{}");
      return obj && typeof obj === "object" ? obj : {};
    } catch { return {}; }
  }
  function setAllScores(obj){
    localStorage.setItem(KEY_ALL_SCORES, JSON.stringify(obj || {}));
  }

  function pushScore(gameId, entry){
    const all = getAllScores();
    const list = Array.isArray(all[gameId]) ? all[gameId] : [];
    list.push({ name: entry.name, score: entry.score, meta: entry.meta || {}, date: Date.now() });
    // sort: higher score first, then date asc
    list.sort((a,b) => (b.score - a.score) || (a.date - b.date));
    all[gameId] = list.slice(0, 20);
    setAllScores(all);
    return all[gameId];
  }

  function getScoresFor(gameId){
    const all = getAllScores();
    return Array.isArray(all[gameId]) ? all[gameId] : [];
  }

  function clearScoresFor(gameId){
    const all = getAllScores();
    delete all[gameId];
    setAllScores(all);
  }

  // Expose a small global API for games and homepage
  window.Octo = {
    getUser,
    setUser,
    pushScore,
    getScoresFor,
    clearScoresFor,
    getAllScores,
  };
})();

// Inject a lightweight floating "Home" button on all game pages
(function(){
  try {
    // Don't inject on the homepage
    const isHome = document.body?.getAttribute('data-octo-home') === '1' || !!document.querySelector('script[src$="home.js"],script[src*="/home.js"]');
    if (isHome) return;
    const btn = document.createElement('a');
    btn.href = '../index.html';
    btn.textContent = '← Home';
    btn.setAttribute('aria-label', 'Back to Octo Games');
    btn.style.position = 'fixed';
    btn.style.top = '12px';
    btn.style.left = '12px';
    btn.style.zIndex = '9999';
    btn.style.padding = '8px 12px';
    btn.style.borderRadius = '10px';
    btn.style.background = 'rgba(14,20,36,0.85)';
    btn.style.color = '#e6eeff';
    btn.style.border = '1px solid rgba(255,255,255,0.12)';
    btn.style.textDecoration = 'none';
    btn.style.font = '600 13px Inter, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif';
    btn.style.backdropFilter = 'saturate(1.2) blur(2px)';
    document.addEventListener('DOMContentLoaded', () => {
      document.body.appendChild(btn);
    });
  } catch {}
})();


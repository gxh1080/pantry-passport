// Shared helpers used by every page.

// ---------- API ----------
async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.details = data.details || [];
    err.status = res.status;
    throw err;
  }
  return data;
}

// ---------- Safe HTML ----------
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Toasts ----------
function toast(message, ms = 2800) {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'toast-wrap';
    wrap.setAttribute('role', 'status');
    wrap.setAttribute('aria-live', 'polite');
    document.body.appendChild(wrap);
  }
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = message;
  wrap.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

// ---------- Personalization (stored in this browser) ----------
const storage = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable - ignore */ }
  },
};
const getChefName = () => storage.get('pp-chef', '');
const setChefName = (name) => storage.set('pp-chef', name);
const getFavorites = () => storage.get('pp-favs', []);
function toggleFavorite(id) {
  const favs = new Set(getFavorites());
  favs.has(id) ? favs.delete(id) : favs.add(id);
  storage.set('pp-favs', [...favs]);
  return favs.has(id);
}

// ---------- Formatting ----------
const FLAVORS = ['sweet', 'salty', 'sour', 'spicy', 'umami', 'bitter'];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function cuisineHue(cuisine) {
  let h = 0;
  for (const ch of String(cuisine)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}
const cuisineColor = (cuisine, alpha = 1) => `hsla(${cuisineHue(cuisine)}, 62%, 52%, ${alpha})`;
const cuisineGradient = (cuisine) => {
  const h = cuisineHue(cuisine);
  return `linear-gradient(135deg, hsl(${h}, 70%, 90%), hsl(${(h + 40) % 360}, 70%, 82%))`;
};

function formatAmount(n) {
  if (n == null || n === '') return '';
  const whole = Math.floor(n);
  const frac = n - whole;
  const fractions = [[0.125, '⅛'], [0.25, '¼'], [0.333, '⅓'], [0.5, '½'], [0.667, '⅔'], [0.75, '¾']];
  const match = fractions.find(([v]) => Math.abs(frac - v) < 0.04);
  if (frac < 0.04) return String(whole);
  if (frac > 0.96) return String(whole + 1);
  if (match) return `${whole || ''}${match[1]}`;
  return (Math.round(n * 10) / 10).toString();
}

const stars = (rating) => {
  if (!rating) return '<span class="muted">Not rated yet</span>';
  const full = Math.round(rating);
  return `<span class="stars" aria-label="${rating} out of 5 stars">${'★'.repeat(full)}${'☆'.repeat(5 - full)}</span> <small class="muted">${rating}</small>`;
};

const difficultyPill = (d) => `<span class="pill ${esc(d).toLowerCase()}">${esc(d)}</span>`;

// Recipe card used on the home + browse pages. `match` is optional pantry-match info.
function recipeCard(r, match) {
  const fav = getFavorites().includes(r.id);
  const matchHtml = match
    ? `<div class="match">
         <div class="match-bar" aria-hidden="true"><span style="width:${match.pct}%"></span></div>
         <small>${match.pct}% match${match.missing.length ? ` · need ${esc(match.missing.slice(0, 3).join(', '))}${match.missing.length > 3 ? '…' : ''}` : ' · you have everything!'}</small>
       </div>`
    : '';
  return `
    <article class="recipe-card">
      <div class="banner" style="background:${cuisineGradient(r.cuisine)}" aria-hidden="true">${esc(r.emoji)}</div>
      <button class="fav-btn" data-fav="${esc(r.id)}" aria-pressed="${fav}" aria-label="${fav ? 'Remove from' : 'Add to'} favorites">${fav ? '❤️' : '🤍'}</button>
      <div class="body">
        <p class="eyebrow">${esc(r.cuisine)}</p>
        <h3><a href="/recipe?id=${encodeURIComponent(r.id)}">${esc(r.title)}</a></h3>
        <div class="meta">
          <span>⏱ ${esc(r.time)} min</span><span>🔥 ${esc(r.nutrition.calories)} cal</span>${difficultyPill(r.difficulty)}
        </div>
        <div>${stars(r.rating)}</div>
        ${matchHtml}
      </div>
    </article>`;
}

// Heart buttons on cards (event delegation).
function wireFavoriteButtons(container, onChange) {
  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fav]');
    if (!btn) return;
    e.preventDefault();
    const on = toggleFavorite(btn.dataset.fav);
    btn.setAttribute('aria-pressed', on);
    btn.setAttribute('aria-label', `${on ? 'Remove from' : 'Add to'} favorites`);
    btn.textContent = on ? '❤️' : '🤍';
    toast(on ? 'Saved to favorites' : 'Removed from favorites');
    if (onChange) onChange();
  });
}

// ---------- Chart.js defaults ----------
if (window.Chart) {
  Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
  Chart.defaults.color = '#6f6358';
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.maintainAspectRatio = false;
}

function radarOptions() {
  return {
    scales: { r: { min: 0, max: 10, ticks: { stepSize: 2, backdropColor: 'transparent' }, grid: { color: '#eadfce' }, angleLines: { color: '#eadfce' }, pointLabels: { font: { size: 13, weight: '600' }, color: '#2b2118' } } },
    plugins: { legend: { position: 'bottom' } },
  };
}

// ---------- Nav ----------
document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  document.querySelectorAll('[data-nav]').forEach((a) => {
    if (a.dataset.nav === page) a.setAttribute('aria-current', 'page');
  });
  const toggle = document.querySelector('.nav-toggle');
  const links = document.getElementById('nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', () => {
      const open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open);
    });
  }
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
});

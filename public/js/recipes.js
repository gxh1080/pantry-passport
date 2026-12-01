(async function browse() {
  const form = document.getElementById('filterForm');
  const grid = document.getElementById('grid');
  const title = document.getElementById('resultsTitle');
  const els = {
    q: document.getElementById('q'),
    cuisine: document.getElementById('cuisine'),
    maxTime: document.getElementById('maxTime'),
    maxTimeOut: document.getElementById('maxTimeOut'),
    difficulty: document.getElementById('difficulty'),
    sort: document.getElementById('sort'),
    favOnly: document.getElementById('favOnly'),
    pantry: document.getElementById('pantry'),
  };

  // Staples most kitchens already have, so they don't count against a match.
  const STAPLES = ['salt', 'water', 'oil', 'olive oil', 'vegetable oil', 'black pepper'];
  let pantryTerms = storage.get('pp-pantry', []);
  els.pantry.value = pantryTerms.join(', ');

  // ---------- Restore filters from the URL (so links like /recipes?maxTime=30 work) ----------
  const params = new URLSearchParams(window.location.search);
  els.q.value = params.get('q') || '';
  els.maxTime.value = params.get('maxTime') || 90;
  els.difficulty.value = params.get('difficulty') || '';
  els.sort.value = params.get('sort') || '';

  try {
    const cuisines = await api('/api/recipes/cuisines');
    els.cuisine.insertAdjacentHTML('beforeend', cuisines.map((c) => `<option value="${esc(c.cuisine)}">${esc(c.cuisine)} (${c.count})</option>`).join(''));
    els.cuisine.value = params.get('cuisine') || '';
  } catch { /* the cuisine list is optional */ }

  const singular = (w) => w.replace(/(es|s)$/, '');
  function pantryMatch(recipe) {
    if (!pantryTerms.length) return null;
    const needed = recipe.ingredients.filter((i) => !STAPLES.includes(i.item));
    const have = needed.filter((i) => pantryTerms.some((t) => {
      const a = singular(i.item); const b = singular(t);
      return a.includes(b) || b.includes(a);
    }));
    const missing = needed.filter((i) => !have.includes(i)).map((i) => i.item);
    return { pct: needed.length ? Math.round((have.length / needed.length) * 100) : 100, missing };
  }

  // ---------- Load + render ----------
  let requestId = 0;
  async function load() {
    const maxTime = Number(els.maxTime.value);
    els.maxTimeOut.textContent = maxTime >= 90 ? 'Any' : `${maxTime} min`;

    const query = new URLSearchParams();
    if (els.q.value.trim()) query.set('q', els.q.value.trim());
    if (els.cuisine.value) query.set('cuisine', els.cuisine.value);
    if (maxTime < 90) query.set('maxTime', maxTime);
    if (els.difficulty.value) query.set('difficulty', els.difficulty.value);
    if (els.sort.value) query.set('sort', els.sort.value);
    history.replaceState(null, '', `/recipes${query.toString() ? `?${query}` : ''}`);

    const id = ++requestId;
    let list;
    try {
      list = await api(`/api/recipes?${query}`);
    } catch (err) {
      grid.innerHTML = `<div class="empty"><p class="big">⚠️</p><p>${esc(err.message)}</p></div>`;
      return;
    }
    if (id !== requestId) return; // a newer request already finished

    if (els.favOnly.checked) {
      const favs = getFavorites();
      list = list.filter((r) => favs.includes(r.id));
    }

    let rows = list.map((r) => ({ r, match: pantryMatch(r) }));
    if (pantryTerms.length) rows.sort((a, b) => b.match.pct - a.match.pct);

    title.textContent = pantryTerms.length
      ? `${rows.length} recipes ranked by what's in your pantry`
      : `${rows.length} recipe${rows.length === 1 ? '' : 's'} found`;

    grid.innerHTML = rows.length
      ? rows.map(({ r, match }) => recipeCard(r, match)).join('')
      : `<div class="empty" style="grid-column:1/-1"><p class="big">🧭</p><p>No recipes match those filters. Try widening your search, or <a href="/add">add your own</a>.</p></div>`;
  }

  // ---------- Events ----------
  let debounce;
  els.q.addEventListener('input', () => { clearTimeout(debounce); debounce = setTimeout(load, 250); });
  [els.cuisine, els.difficulty, els.sort, els.favOnly].forEach((el) => el.addEventListener('change', load));
  els.maxTime.addEventListener('input', load);
  form.addEventListener('submit', (e) => { e.preventDefault(); load(); });
  form.addEventListener('reset', () => setTimeout(load, 0));

  document.getElementById('pantryForm').addEventListener('submit', (e) => {
    e.preventDefault();
    pantryTerms = els.pantry.value.split(/[,\n]/).map((s) => s.trim().toLowerCase()).filter(Boolean);
    storage.set('pp-pantry', pantryTerms);
    toast(pantryTerms.length ? `Matching against ${pantryTerms.length} ingredients 🧺` : 'Pantry cleared');
    load();
  });
  document.getElementById('pantryClear').addEventListener('click', () => {
    els.pantry.value = '';
    pantryTerms = [];
    storage.set('pp-pantry', []);
    load();
  });

  wireFavoriteButtons(grid, () => { if (els.favOnly.checked) load(); });
  load();
}());

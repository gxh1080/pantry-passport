(async function recipePage() {
  const root = document.getElementById('recipe');
  const id = new URLSearchParams(window.location.search).get('id');
  let recipe;
  let allRecipes = [];

  try {
    if (!id) throw new Error('No recipe selected');
    [recipe, allRecipes] = await Promise.all([api(`/api/recipes/${encodeURIComponent(id)}`), api('/api/recipes')]);
  } catch (err) {
    root.innerHTML = `<div class="empty"><p class="big">🧳</p><h1>Recipe not found</h1><p>${esc(err.message)}</p><a class="btn btn-primary" href="/recipes">Browse recipes</a></div>`;
    root.removeAttribute('aria-busy');
    return;
  }

  document.title = `${recipe.title} · Pantry Passport`;
  let servings = recipe.servings;

  // ---------- Render ----------
  root.innerHTML = `
    <header class="recipe-hero">
      <div class="big-emoji" style="background:${cuisineGradient(recipe.cuisine)}" aria-hidden="true">${esc(recipe.emoji)}</div>
      <div>
        <p class="eyebrow">${esc(recipe.cuisine)}${recipe.country ? ` · ${esc(recipe.country)}` : ''}</p>
        <h1>${esc(recipe.title)}</h1>
        <div class="facts">
          <span>⏱ <strong>${recipe.time}</strong> min</span>
          <span>🍽 <strong>${recipe.servings}</strong> servings</span>
          <span>${difficultyPill(recipe.difficulty)}</span>
          <span>🔥 <strong>${recipe.nutrition.calories}</strong> cal/serving</span>
          <span>${stars(recipe.rating)}</span>
          <span>🛂 cooked <strong>${recipe.cookCount}</strong>×</span>
        </div>
        ${recipe.story ? `<blockquote class="story">${esc(recipe.story)}</blockquote>` : ''}
        <div class="action-row">
          <button class="btn btn-primary" id="startCook" type="button">▶ Start cook mode</button>
          <button class="btn btn-ghost" id="logCook" type="button">✅ I cooked this</button>
          <button class="btn btn-ghost" id="favBtn" type="button"></button>
          <a class="btn btn-ghost" href="/add?id=${encodeURIComponent(recipe.id)}">✏️ Edit</a>
          <button class="btn btn-danger" id="deleteBtn" type="button">Delete</button>
        </div>
      </div>
    </header>

    <div class="detail-grid">
      <section class="card ingredients" aria-labelledby="ingTitle">
        <h2 id="ingTitle" style="font-size:1.4rem">Ingredients</h2>
        <div class="scaler">
          <button type="button" id="servDown" aria-label="Fewer servings">−</button>
          <span><strong id="servCount">${servings}</strong> servings</span>
          <button type="button" id="servUp" aria-label="More servings">+</button>
        </div>
        <ul id="ingList"></ul>
      </section>

      <section class="card steps" aria-labelledby="stepsTitle">
        <h2 id="stepsTitle" style="font-size:1.4rem">Method</h2>
        <ol>${recipe.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
        ${recipe.tags && recipe.tags.length ? `<p>${recipe.tags.map((t) => `<span class="pill">#${esc(t)}</span>`).join(' ')}</p>` : ''}
      </section>

      <aside aria-label="Recipe data">
        <figure class="card" style="margin:0 0 1.5rem">
          <h2 style="font-size:1.2rem">Flavor fingerprint</h2>
          <div class="chart-box"><canvas id="flavorChart" role="img" aria-label="Flavor radar chart for this recipe"></canvas></div>
          <figcaption class="muted" style="font-size:.82rem" id="flavorCaption"></figcaption>
        </figure>
        <figure class="card" style="margin:0">
          <h2 style="font-size:1.2rem">Where the calories come from</h2>
          <div class="chart-box" style="min-height:240px"><canvas id="macroChart" role="img" aria-label="Doughnut chart of calories from protein, carbs and fat"></canvas></div>
          <figcaption class="muted" style="font-size:.82rem">Per serving: ${recipe.nutrition.protein}g protein · ${recipe.nutrition.carbs}g carbs · ${recipe.nutrition.fat}g fat</figcaption>
        </figure>
      </aside>
    </div>`;
  root.removeAttribute('aria-busy');

  // ---------- Ingredients + servings scaler ----------
  const ingList = document.getElementById('ingList');
  function renderIngredients() {
    const factor = servings / recipe.servings;
    ingList.innerHTML = recipe.ingredients.map((ing, i) => {
      const amount = ing.amount != null ? formatAmount(ing.amount * factor) : '';
      return `<li><label><input type="checkbox" id="ing${i}"><span><span class="qty">${esc(amount)} ${esc(ing.unit || '')}</span> ${esc(ing.item)}</span></label></li>`;
    }).join('');
    document.getElementById('servCount').textContent = servings;
  }
  document.getElementById('servDown').addEventListener('click', () => { if (servings > 1) { servings -= 1; renderIngredients(); } });
  document.getElementById('servUp').addEventListener('click', () => { if (servings < 50) { servings += 1; renderIngredients(); } });
  renderIngredients();

  // ---------- Favorite ----------
  const favBtn = document.getElementById('favBtn');
  const renderFav = () => { favBtn.textContent = getFavorites().includes(recipe.id) ? '❤️ Saved' : '🤍 Save'; };
  favBtn.addEventListener('click', () => { const on = toggleFavorite(recipe.id); renderFav(); toast(on ? 'Saved to favorites' : 'Removed from favorites'); });
  renderFav();

  // ---------- Delete ----------
  document.getElementById('deleteBtn').addEventListener('click', async () => {
    if (!window.confirm(`Delete "${recipe.title}"? This can't be undone.`)) return;
    try {
      await api(`/api/recipes/${encodeURIComponent(recipe.id)}`, { method: 'DELETE' });
      toast('Recipe deleted');
      setTimeout(() => { window.location.href = '/recipes'; }, 600);
    } catch (err) { toast(err.message); }
  });

  // ---------- Charts ----------
  const cuisinePeers = allRecipes.filter((r) => r.cuisine === recipe.cuisine && r.id !== recipe.id);
  const comparePool = cuisinePeers.length ? cuisinePeers : allRecipes.filter((r) => r.id !== recipe.id);
  const compareLabel = cuisinePeers.length ? `Other ${recipe.cuisine} dishes` : 'Average of all recipes';
  const avg = FLAVORS.map((f) => (comparePool.length ? comparePool.reduce((s, r) => s + r.flavor[f], 0) / comparePool.length : 0));

  new Chart(document.getElementById('flavorChart'), {
    type: 'radar',
    data: {
      labels: FLAVORS.map(cap),
      datasets: [
        { label: recipe.title, data: FLAVORS.map((f) => recipe.flavor[f]), borderColor: '#c8553d', backgroundColor: 'rgba(200,85,61,.22)', pointBackgroundColor: '#c8553d', borderWidth: 2 },
        { label: compareLabel, data: avg, borderColor: '#588b8b', backgroundColor: 'rgba(88,139,139,.08)', borderDash: [5, 4], pointRadius: 0, borderWidth: 1.5 },
      ],
    },
    options: radarOptions(),
  });
  const topFlavor = FLAVORS.reduce((a, b) => (recipe.flavor[b] > recipe.flavor[a] ? b : a));
  document.getElementById('flavorCaption').textContent = `Dominant taste: ${cap(topFlavor)} (${recipe.flavor[topFlavor]}/10). Dashed line = ${compareLabel.toLowerCase()}.`;

  const n = recipe.nutrition;
  new Chart(document.getElementById('macroChart'), {
    type: 'doughnut',
    data: {
      labels: ['Protein', 'Carbs', 'Fat'],
      datasets: [{ data: [n.protein * 4, n.carbs * 4, n.fat * 9], backgroundColor: ['#588b8b', '#f2a541', '#c8553d'], borderWidth: 0 }],
    },
    options: {
      cutout: '62%',
      plugins: {
        legend: { position: 'bottom' },
        tooltip: { callbacks: { label: (ctx) => { const total = ctx.dataset.data.reduce((a, b) => a + b, 0) || 1; return `${ctx.label}: ${Math.round(ctx.raw)} cal (${Math.round((ctx.raw / total) * 100)}%)`; } } },
      },
    },
  });

  // ---------- "I cooked this" ----------
  const cookDialog = document.getElementById('cookDialog');
  const cookForm = document.getElementById('cookForm');
  const openCookDialog = () => { cookDialog.returnValue = ''; cookDialog.showModal(); };
  document.getElementById('logCook').addEventListener('click', openCookDialog);
  cookDialog.addEventListener('close', async () => {
    if (cookDialog.returnValue !== 'save') return;
    const data = new FormData(cookForm);
    try {
      const result = await api(`/api/recipes/${encodeURIComponent(recipe.id)}/cook`, {
        method: 'POST',
        body: { rating: data.get('rating') ? Number(data.get('rating')) : null, note: data.get('note') },
      });
      cookForm.reset();
      if (result.newStamp) toast(`🛂 New stamp: ${recipe.cuisine}! +${result.xpEarned} XP`, 4000);
      else toast(`Logged! +${result.xpEarned} XP`);
      setTimeout(() => window.location.reload(), 1400);
    } catch (err) { toast(err.message); }
  });

  // ---------- Cook mode ----------
  const cookMode = document.getElementById('cookMode');
  const stepText = document.getElementById('stepText');
  const stepCount = document.getElementById('stepCount');
  const cookBar = document.getElementById('cookBar');
  const nextBtn = document.getElementById('nextStep');
  const prevBtn = document.getElementById('prevStep');
  const timerWrap = document.getElementById('timerWrap');
  const timerEl = document.getElementById('timer');
  const timerBtn = document.getElementById('timerBtn');
  let step = 0; let timerId = null; let remaining = 0;

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  function stopTimer() { clearInterval(timerId); timerId = null; timerBtn.textContent = 'Start timer'; }

  function showStep() {
    stopTimer();
    const text = recipe.steps[step];
    stepText.textContent = text;
    stepCount.textContent = `Step ${step + 1} of ${recipe.steps.length}`;
    cookBar.style.width = `${((step + 1) / recipe.steps.length) * 100}%`;
    prevBtn.disabled = step === 0;
    nextBtn.textContent = step === recipe.steps.length - 1 ? 'Finish & stamp 🛂' : 'Next →';
    // Detect a time in the step ("for 20 minutes", "30 seconds") and offer a timer.
    const m = text.match(/(\d+(?:\.\d+)?)\s*(minutes?|mins?|seconds?|secs?)/i);
    timerWrap.hidden = !m;
    timerEl.classList.remove('done');
    if (m) {
      remaining = Math.round(Number(m[1]) * (/^s/i.test(m[2]) ? 1 : 60));
      timerEl.textContent = fmt(remaining);
    }
  }

  timerBtn.addEventListener('click', () => {
    if (timerId) { stopTimer(); return; }
    timerBtn.textContent = 'Pause';
    timerId = setInterval(() => {
      remaining = Math.max(0, remaining - 1);
      timerEl.textContent = fmt(remaining);
      if (remaining === 0) {
        stopTimer();
        timerEl.classList.add('done');
        toast('⏰ Timer done!');
        if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      }
    }, 1000);
  });

  document.getElementById('startCook').addEventListener('click', () => { step = 0; showStep(); cookMode.showModal(); });
  prevBtn.addEventListener('click', () => { if (step > 0) { step -= 1; showStep(); } });
  nextBtn.addEventListener('click', () => {
    if (step < recipe.steps.length - 1) { step += 1; showStep(); } else { cookMode.close(); openCookDialog(); }
  });
  document.getElementById('exitCook').addEventListener('click', () => cookMode.close());
  cookMode.addEventListener('close', stopTimer);
  cookMode.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') nextBtn.click();
    if (e.key === 'ArrowLeft') prevBtn.click();
  });
}());

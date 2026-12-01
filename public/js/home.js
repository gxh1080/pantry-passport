(async function home() {
  // ---------- Personal greeting ----------
  const hello = document.getElementById('hello');
  const nameInput = document.getElementById('chefName');
  const renderGreeting = () => {
    const name = getChefName();
    hello.textContent = name ? `Welcome back, Chef ${name}` : 'Welcome, traveler';
    nameInput.value = name;
  };
  renderGreeting();
  document.getElementById('nameForm').addEventListener('submit', (e) => {
    e.preventDefault();
    setChefName(nameInput.value.trim());
    renderGreeting();
    toast(nameInput.value.trim() ? `Nice to meet you, Chef ${nameInput.value.trim()}! 👩‍🍳` : 'Name cleared');
  });

  let recipes; let stats;
  try {
    [recipes, stats] = await Promise.all([api('/api/recipes'), api(`/api/stats?tz=${new Date().getTimezoneOffset()}`)]);
  } catch (err) {
    toast(`Could not load data: ${err.message}`);
    return;
  }

  // ---------- Passport preview ----------
  document.getElementById('heroPassportText').textContent =
    `Stamps collected: ${stats.totals.cuisinesCooked} of ${stats.totals.cuisines} · Level ${stats.level.number} ${stats.level.title}`;
  document.getElementById('miniStamps').innerHTML = stats.stamps
    .map((s) => `<span class="${s.stamped ? 'on' : ''}" title="${esc(s.cuisine)}${s.stamped ? ' (stamped)' : ''}">${esc(s.emoji)}</span>`)
    .join('');

  // ---------- Chapter 1: flavor radar ----------
  const cuisineFlavor = stats.cuisineFlavor;
  const preferred = ['Mexican', 'Japanese', 'Italian'].filter((c) => cuisineFlavor.some((x) => x.cuisine === c));
  let selected = preferred.length ? preferred : cuisineFlavor.slice(0, 3).map((x) => x.cuisine);

  const chips = document.getElementById('cuisineChips');
  const renderChips = () => {
    chips.innerHTML = cuisineFlavor
      .map(({ cuisine }) => `<button type="button" class="chip" data-cuisine="${esc(cuisine)}" aria-pressed="${selected.includes(cuisine)}">${esc(cuisine)}</button>`)
      .join('');
  };

  const radar = new Chart(document.getElementById('flavorRadar'), {
    type: 'radar',
    data: { labels: FLAVORS.map(cap), datasets: [] },
    options: radarOptions(),
  });

  function updateRadar() {
    radar.data.datasets = selected.map((c) => {
      const f = cuisineFlavor.find((x) => x.cuisine === c).flavor;
      return {
        label: c,
        data: FLAVORS.map((k) => f[k]),
        borderColor: cuisineColor(c),
        backgroundColor: cuisineColor(c, 0.18),
        pointBackgroundColor: cuisineColor(c),
        borderWidth: 2,
      };
    });
    radar.update();

    // Data-driven sentence about what the chart shows.
    const insight = document.getElementById('flavorInsight');
    if (!selected.length) { insight.textContent = 'Pick a cuisine to see its fingerprint.'; return; }
    const lines = selected.map((c) => {
      const f = cuisineFlavor.find((x) => x.cuisine === c).flavor;
      const top = FLAVORS.reduce((a, b) => (f[b] > f[a] ? b : a));
      return `<strong>${esc(c)}</strong> leans <strong>${top}</strong> (${f[top]}/10)`;
    });
    insight.innerHTML = `💡 ${lines.join(' · ')}.`;
  }

  chips.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cuisine]');
    if (!btn) return;
    const c = btn.dataset.cuisine;
    if (selected.includes(c)) selected = selected.filter((x) => x !== c);
    else {
      selected.push(c);
      if (selected.length > 3) selected.shift(); // keep the chart readable
    }
    renderChips();
    updateRadar();
  });
  renderChips();
  updateRadar();

  // ---------- Chapter 2: time vs calories bubble chart ----------
  const scatter = new Chart(document.getElementById('timeScatter'), {
    type: 'bubble',
    data: {
      datasets: [{
        label: 'Recipes',
        data: recipes.map((r) => ({ x: r.time, y: r.nutrition.calories, r: 6 + r.flavor.spicy * 1.6, recipe: r })),
        backgroundColor: recipes.map((r) => cuisineColor(r.cuisine, 0.55)),
        borderColor: recipes.map((r) => cuisineColor(r.cuisine)),
      }],
    },
    options: {
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const r = ctx.raw.recipe;
              return `${r.emoji} ${r.title}: ${r.time} min, ${r.nutrition.calories} cal, spice ${r.flavor.spicy}/10`;
            },
          },
        },
      },
      scales: {
        x: { title: { display: true, text: 'Cook time (minutes)' }, beginAtZero: true, grid: { color: '#f0e6d8' } },
        y: { title: { display: true, text: 'Calories per serving' }, beginAtZero: true, grid: { color: '#f0e6d8' } },
      },
      onClick: (evt, elements) => {
        if (elements.length) {
          const r = scatter.data.datasets[0].data[elements[0].index].recipe;
          window.location.href = `/recipe?id=${encodeURIComponent(r.id)}`;
        }
      },
      onHover: (evt, elements) => { evt.native.target.style.cursor = elements.length ? 'pointer' : 'default'; },
    },
  });

  const quick = recipes.filter((r) => r.time <= 30);
  const fastest = [...recipes].sort((a, b) => a.time - b.time)[0];
  const spiciest = [...recipes].sort((a, b) => b.flavor.spicy - a.flavor.spicy)[0];
  document.getElementById('speedInsight').innerHTML = recipes.length
    ? `💡 <strong>${quick.length} of ${recipes.length}</strong> recipes are ready in 30 minutes or less. The fastest trip is <strong>${esc(fastest.title)}</strong> (${fastest.time} min); the boldest is <strong>${esc(spiciest.title)}</strong> at spice ${spiciest.flavor.spicy}/10.`
    : 'Add a recipe to see it here.';

  // ---------- Chapter 3: recipe of the day ----------
  const featured = document.getElementById('featured');
  if (recipes.length) {
    const start = new Date(new Date().getFullYear(), 0, 0);
    const dayOfYear = Math.floor((Date.now() - start) / 86400000);
    const r = recipes[dayOfYear % recipes.length];
    featured.innerHTML = `
      <div class="big-emoji" style="background:${cuisineGradient(r.cuisine)}" aria-hidden="true">${esc(r.emoji)}</div>
      <div>
        <p class="eyebrow">${esc(r.cuisine)} · ${esc(r.country)}</p>
        <h3 style="font-size:1.8rem">${esc(r.title)}</h3>
        <p class="story">${esc(r.story)}</p>
        <p class="muted">⏱ ${r.time} min · ${difficultyPill(r.difficulty)} · ${r.ingredients.length} ingredients</p>
        <a class="btn btn-primary" href="/recipe?id=${encodeURIComponent(r.id)}">Take this trip →</a>
      </div>`;
  }

  // ---------- Quick trips ----------
  const grid = document.getElementById('quickGrid');
  grid.innerHTML = quick.slice(0, 4).map((r) => recipeCard(r)).join('') || '<p class="muted">No quick recipes yet.</p>';
  wireFavoriteButtons(grid);
}());

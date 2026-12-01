(async function passportPage() {
  const charts = [];
  const destroyCharts = () => { while (charts.length) charts.pop().destroy(); };

  async function load() {
    let s;
    try {
      s = await api(`/api/stats?tz=${new Date().getTimezoneOffset()}`);
    } catch (err) {
      toast(`Could not load passport: ${err.message}`);
      return;
    }
    destroyCharts();

    // ---------- ID card ----------
    const name = getChefName();
    document.getElementById('holder').textContent = name ? `Chef ${name}` : 'Chef Traveler';
    document.getElementById('levelTitle').textContent = `Level ${s.level.number} · ${s.level.title} · ${s.level.xp} XP total`;
    document.getElementById('xpFill').style.width = `${s.level.progress}%`;
    document.getElementById('xpBar').setAttribute('aria-valuenow', s.level.progress);
    document.getElementById('xpText').textContent = `${s.level.progress} / 100 XP to level ${s.level.number + 1}`;

    const unstamped = s.stamps.filter((x) => !x.stamped);
    const nextBadge = s.badges.find((b) => !b.earned);
    document.getElementById('nextGoal').textContent = unstamped.length
      ? `Next stop idea: ${unstamped[0].emoji} ${unstamped[0].cuisine} (+25 XP for a new stamp)${nextBadge ? ` · Next badge: ${nextBadge.icon} ${nextBadge.name}` : ''}`
      : '🌍 Every cuisine stamped. You\'ve seen the world!';

    // ---------- KPIs ----------
    const earned = s.badges.filter((b) => b.earned).length;
    document.getElementById('kStamps').textContent = `${s.totals.cuisinesCooked}/${s.totals.cuisines}`;
    document.getElementById('kCooks').textContent = s.totals.cooks;
    document.getElementById('kStreak').textContent = `${s.streak.current}🔥`;
    document.getElementById('kBest').textContent = s.streak.longest;
    document.getElementById('kBadges').textContent = `${earned}/${s.badges.length}`;

    // ---------- Stamps + badges ----------
    document.getElementById('stamps').innerHTML = s.stamps.map((st, i) => `
      <div class="stamp ${st.stamped ? 'on' : ''}" style="--tilt:${(i % 2 ? 1 : -1) * (4 + (i * 3) % 7)}deg;animation-delay:${i * 60}ms"
           title="${st.stamped ? `First cooked ${new Date(st.firstCooked).toLocaleDateString()} · ${st.count} meal(s)` : 'Not visited yet'}">
        <div><div class="e" aria-hidden="true">${esc(st.emoji)}</div><div class="n">${esc(st.cuisine)}</div>
        ${st.stamped ? `<small>${st.count}× · ${new Date(st.firstCooked).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small>` : '<small>not yet</small>'}</div>
      </div>`).join('');

    document.getElementById('badges').innerHTML = s.badges.map((b) => `
      <div class="badge ${b.earned ? '' : 'locked'}">
        <div class="icon" aria-hidden="true">${b.icon}</div>
        <strong>${esc(b.name)}</strong>
        <small>${esc(b.desc)}${b.earned ? ' ✓' : ''}</small>
        <span class="sr-only">${b.earned ? 'Earned' : 'Locked'}</span>
      </div>`).join('');

    // ---------- History ----------
    document.getElementById('history').innerHTML = s.recentCooks.length
      ? s.recentCooks.map((c) => `
        <li>
          <span class="e" aria-hidden="true">${esc(c.emoji)}</span>
          <div style="flex:1">
            <a href="/recipe?id=${encodeURIComponent(c.recipeId)}"><strong>${esc(c.recipeTitle)}</strong></a>
            <div class="muted" style="font-size:.85rem">${esc(c.cuisine)} · <time datetime="${esc(c.cookedAt)}">${new Date(c.cookedAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</time>${c.note ? ` · "${esc(c.note)}"` : ''}</div>
          </div>
          ${c.rating ? `<span class="stars" aria-label="${c.rating} stars">${'★'.repeat(c.rating)}</span>` : ''}
        </li>`).join('')
      : '<li class="muted">No entries yet.</li>';

    // ---------- Charts ----------
    const empty = s.totals.cooks === 0;
    document.getElementById('emptyCharts').hidden = !empty;
    document.getElementById('charts').hidden = empty;
    if (empty) return;

    const grid = { color: '#f0e6d8' };
    charts.push(new Chart(document.getElementById('activityChart'), {
      type: 'bar',
      data: {
        labels: s.activity.map((d) => new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })),
        datasets: [{ label: 'Meals', data: s.activity.map((d) => d.count), backgroundColor: s.activity.map((d, i) => (i === s.activity.length - 1 ? '#c8553d' : '#f2a541')), borderRadius: 6 }],
      },
      options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid }, x: { grid: { display: false } } } },
    }));

    const cuisines = Object.keys(s.cooksByCuisine);
    charts.push(new Chart(document.getElementById('cuisineChart'), {
      type: 'polarArea',
      data: {
        labels: cuisines,
        datasets: [{ data: cuisines.map((c) => s.cooksByCuisine[c]), backgroundColor: cuisines.map((c) => cuisineColor(c, 0.65)), borderColor: '#fff' }],
      },
      options: { scales: { r: { ticks: { precision: 0, backdropColor: 'transparent' }, grid: { color: '#eadfce' } } }, plugins: { legend: { position: 'right' } } },
    }));

    charts.push(new Chart(document.getElementById('tasteChart'), {
      type: 'radar',
      data: {
        labels: FLAVORS.map(cap),
        datasets: [{ label: 'What you cook', data: FLAVORS.map((f) => s.tasteProfile[f]), borderColor: '#1f3a5f', backgroundColor: 'rgba(31,58,95,.18)', pointBackgroundColor: '#1f3a5f' }],
      },
      options: { ...radarOptions(), plugins: { legend: { display: false } } },
    }));
    const top = FLAVORS.reduce((a, b) => (s.tasteProfile[b] > s.tasteProfile[a] ? b : a));
    const low = FLAVORS.reduce((a, b) => (s.tasteProfile[b] < s.tasteProfile[a] ? b : a));
    document.getElementById('tasteCaption').textContent = `You gravitate toward ${top} food (${s.tasteProfile[top]}/10). Want to branch out? Try something more ${low}.`;

    const m = s.macros;
    charts.push(new Chart(document.getElementById('macroChart'), {
      type: 'doughnut',
      data: { labels: ['Protein', 'Carbs', 'Fat'], datasets: [{ data: [m.protein * 4, m.carbs * 4, m.fat * 9], backgroundColor: ['#588b8b', '#f2a541', '#c8553d'], borderWidth: 0 }] },
      options: { cutout: '62%', plugins: { legend: { position: 'bottom' } } },
    }));
    document.getElementById('macroCaption').textContent = `${m.calories.toLocaleString()} calories cooked (one serving per meal logged): ${m.protein}g protein, ${m.carbs}g carbs, ${m.fat}g fat.`;
  }

  document.getElementById('demoBtn').addEventListener('click', async () => {
    try { await api('/api/stats/demo', { method: 'POST' }); toast('Sample journey loaded ✈️'); load(); } catch (err) { toast(err.message); }
  });
  document.getElementById('resetBtn').addEventListener('click', async () => {
    if (!window.confirm('Reset your passport? This clears all cook logs, stamps and ratings.')) return;
    try { await api('/api/stats/cooks', { method: 'DELETE' }); toast('Passport reset'); load(); } catch (err) { toast(err.message); }
  });

  load();
}());

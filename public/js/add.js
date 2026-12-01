(async function addPage() {
  const form = document.getElementById('recipeForm');
  const F = form.elements;
  const ingRows = document.getElementById('ingRows');
  const sliders = document.getElementById('sliders');
  const errorsBox = document.getElementById('errors');
  const editId = new URLSearchParams(window.location.search).get('id');

  // ---------- Ingredient rows ----------
  function addIngredientRow(ing = { amount: '', unit: '', item: '' }) {
    const row = document.createElement('div');
    row.className = 'ing-row';
    const n = ingRows.children.length + 1;
    row.innerHTML = `
      <input type="number" step="any" min="0" aria-label="Amount for ingredient ${n}" value="${esc(ing.amount ?? '')}" data-k="amount">
      <input aria-label="Unit for ingredient ${n}" placeholder="cup" value="${esc(ing.unit || '')}" data-k="unit">
      <input aria-label="Ingredient ${n}" placeholder="rice" value="${esc(ing.item || '')}" data-k="item">
      <button type="button" aria-label="Remove ingredient ${n}">✕</button>`;
    row.querySelector('button').addEventListener('click', () => { if (ingRows.children.length > 1) row.remove(); });
    ingRows.appendChild(row);
  }
  document.getElementById('addIng').addEventListener('click', () => {
    addIngredientRow();
    ingRows.lastElementChild.querySelector('[data-k="amount"]').focus();
  });

  // ---------- Flavor sliders + live radar ----------
  sliders.innerHTML = FLAVORS.map((f) => `
    <div class="field">
      <label for="fl-${f}">${cap(f)}</label>
      <input type="range" id="fl-${f}" name="fl-${f}" min="0" max="10" value="3">
      <output for="fl-${f}" id="out-${f}">3</output>
    </div>`).join('');

  const radar = new Chart(document.getElementById('previewRadar'), {
    type: 'radar',
    data: { labels: FLAVORS.map(cap), datasets: [{ label: 'Your recipe', data: FLAVORS.map(() => 3), borderColor: '#c8553d', backgroundColor: 'rgba(200,85,61,.22)', pointBackgroundColor: '#c8553d' }] },
    options: { ...radarOptions(), plugins: { legend: { display: false } } },
  });
  function updatePreview() {
    radar.data.datasets[0].data = FLAVORS.map((f) => Number(document.getElementById(`fl-${f}`).value));
    FLAVORS.forEach((f) => { document.getElementById(`out-${f}`).textContent = document.getElementById(`fl-${f}`).value; });
    const emoji = F.emoji.value.trim() || '🍽️';
    document.getElementById('previewTitle').textContent = `${emoji} ${F.title.value.trim() || 'Your recipe'}`;
    radar.update('none');
  }
  form.addEventListener('input', updatePreview);

  // ---------- Cuisine suggestions ----------
  api('/api/recipes/cuisines')
    .then((list) => { document.getElementById('cuisineList').innerHTML = list.map((c) => `<option value="${esc(c.cuisine)}">`).join(''); })
    .catch(() => {});

  // ---------- Edit mode: prefill ----------
  if (editId) {
    try {
      const r = await api(`/api/recipes/${encodeURIComponent(editId)}`);
      document.title = `Edit ${r.title} · Pantry Passport`;
      document.getElementById('formEyebrow').textContent = 'Edit destination';
      document.getElementById('formTitle').textContent = `Edit "${r.title}"`;
      document.getElementById('submitBtn').textContent = 'Save changes';
      ['title', 'emoji', 'cuisine', 'country', 'time', 'servings', 'difficulty', 'story'].forEach((k) => { F[k].value = r[k] ?? ''; });
      F.tags.value = (r.tags || []).join(', ');
      F.steps.value = r.steps.join('\n');
      ['calories', 'protein', 'carbs', 'fat'].forEach((k) => { F[k].value = r.nutrition[k]; });
      FLAVORS.forEach((f) => { document.getElementById(`fl-${f}`).value = r.flavor[f]; });
      r.ingredients.forEach(addIngredientRow);
    } catch (err) {
      toast(`Could not load recipe: ${err.message}`);
    }
  }
  if (!ingRows.children.length) { addIngredientRow(); addIngredientRow(); addIngredientRow(); }
  updatePreview();

  // ---------- Submit ----------
  function showErrors(list) {
    errorsBox.hidden = !list.length;
    errorsBox.innerHTML = list.length ? `<strong>Please fix the following:</strong><ul>${list.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : '';
    if (list.length) errorsBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ingredients = [...ingRows.children].map((row) => ({
      amount: row.querySelector('[data-k="amount"]').value,
      unit: row.querySelector('[data-k="unit"]').value,
      item: row.querySelector('[data-k="item"]').value,
    })).filter((i) => i.item.trim());

    const body = {
      title: F.title.value,
      emoji: F.emoji.value,
      cuisine: F.cuisine.value,
      country: F.country.value,
      time: F.time.value,
      servings: F.servings.value,
      difficulty: F.difficulty.value,
      story: F.story.value,
      tags: F.tags.value,
      steps: F.steps.value,
      ingredients,
      nutrition: { calories: F.calories.value, protein: F.protein.value, carbs: F.carbs.value, fat: F.fat.value },
      flavor: Object.fromEntries(FLAVORS.map((f) => [f, document.getElementById(`fl-${f}`).value])),
    };

    // Quick client-side check (the server validates again).
    const errs = [];
    if (!body.title.trim()) errs.push('Recipe name is required.');
    if (!body.cuisine.trim()) errs.push('Cuisine is required.');
    if (!ingredients.length) errs.push('Add at least one ingredient.');
    if (!body.steps.trim()) errs.push('Add at least one step.');
    showErrors(errs);
    if (errs.length) return;

    const btn = document.getElementById('submitBtn');
    btn.disabled = true;
    try {
      const saved = editId
        ? await api(`/api/recipes/${encodeURIComponent(editId)}`, { method: 'PUT', body })
        : await api('/api/recipes', { method: 'POST', body });
      toast(editId ? 'Changes saved ✨' : 'Recipe published! ✍️');
      setTimeout(() => { window.location.href = `/recipe?id=${encodeURIComponent(saved.id)}`; }, 700);
    } catch (err) {
      showErrors(err.details && err.details.length ? err.details : [err.message]);
      btn.disabled = false;
    }
  });
}());

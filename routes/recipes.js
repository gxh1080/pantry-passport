const express = require('express');
const { asyncHandler } = require('../middleware/errors');
const { validateRecipe, validateCook } = require('../middleware/validate');

const router = express.Router();
const store = (req) => req.app.locals.store;

// Adds the average rating and strips internal counters.
function present(r) {
  const { ratingSum, ratingCount, ...rest } = r;
  return { ...rest, rating: ratingCount ? Math.round((ratingSum / ratingCount) * 10) / 10 : null, ratingCount };
}

const SORTS = {
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  quickest: (a, b) => a.time - b.time,
  calories: (a, b) => a.nutrition.calories - b.nutrition.calories,
  popular: (a, b) => b.cookCount - a.cookCount,
  rating: (a, b) => (b.rating || 0) - (a.rating || 0),
  title: (a, b) => a.title.localeCompare(b.title),
};

// GET /api/recipes?q=&cuisine=&maxTime=&difficulty=&sort=
router.get('/', asyncHandler(async (req, res) => {
  const { q, cuisine, difficulty, sort } = req.query;
  const maxTime = Number(req.query.maxTime) || undefined;
  let list = (await store(req).listRecipes({ q: q && String(q).slice(0, 60), cuisine, difficulty, maxTime })).map(present);
  if (SORTS[sort]) list = list.sort(SORTS[sort]);
  res.json(list);
}));

// GET /api/recipes/cuisines  -> [{ cuisine, count }]
router.get('/cuisines', asyncHandler(async (req, res) => {
  const counts = {};
  (await store(req).listRecipes()).forEach((r) => { counts[r.cuisine] = (counts[r.cuisine] || 0) + 1; });
  res.json(Object.entries(counts).sort().map(([cuisine, count]) => ({ cuisine, count })));
}));

// GET /api/recipes/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const recipe = await store(req).getRecipe(req.params.id);
  if (!recipe) return res.status(404).json({ error: 'Recipe not found' });
  res.json(present(recipe));
}));

// POST /api/recipes
router.post('/', validateRecipe, asyncHandler(async (req, res) => {
  const recipe = await store(req).createRecipe(req.clean);
  res.status(201).json(present(recipe));
}));

// PUT /api/recipes/:id
router.put('/:id', validateRecipe, asyncHandler(async (req, res) => {
  const recipe = await store(req).updateRecipe(req.params.id, req.clean);
  if (!recipe) return res.status(404).json({ error: 'Recipe not found' });
  res.json(present(recipe));
}));

// DELETE /api/recipes/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  const ok = await store(req).deleteRecipe(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Recipe not found' });
  res.status(204).end();
}));

// POST /api/recipes/:id/cook  { rating?, note? }  -> logs a cook (earns a stamp + XP)
router.post('/:id/cook', validateCook, asyncHandler(async (req, res) => {
  const recipe = await store(req).getRecipe(req.params.id);
  if (!recipe) return res.status(404).json({ error: 'Recipe not found' });
  const cooksBefore = await store(req).listCooks();
  const newStamp = !cooksBefore.some((c) => c.cuisine === recipe.cuisine);
  const cook = await store(req).logCook(recipe, req.clean);
  res.status(201).json({ cook, newStamp, xpEarned: 10 + (newStamp ? 25 : 0) + (req.clean.rating ? 2 : 0) });
}));

module.exports = router;

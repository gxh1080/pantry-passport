const express = require('express');
const { asyncHandler } = require('../middleware/errors');
const { computeStats } = require('../lib/stats');

const router = express.Router();
const store = (req) => req.app.locals.store;

// GET /api/stats?tz=<minutes from getTimezoneOffset()>
router.get('/', asyncHandler(async (req, res) => {
  const tz = Math.max(-840, Math.min(840, Number(req.query.tz) || 0));
  const [recipes, cooks] = await Promise.all([store(req).listRecipes(), store(req).listCooks()]);
  res.json(computeStats(recipes, cooks, tz));
}));

// DELETE /api/stats/cooks -> reset the passport (cook history, counts, ratings)
router.delete('/cooks', asyncHandler(async (req, res) => {
  await store(req).clearCooks();
  res.status(204).end();
}));

// POST /api/stats/demo -> fills in two weeks of sample cooking so the charts have data (great for the demo video)
router.post('/demo', asyncHandler(async (req, res) => {
  const recipes = await store(req).listRecipes();
  if (!recipes.length) return res.status(400).json({ error: 'No recipes to cook yet' });
  const plan = [
    [13, 0, 4], [11, 1, 5], [9, 2, 4], [8, 3, 5], [6, 4, null], [5, 0, 5],
    [4, 5, 4], [2, 6, 5], [1, 7, 3], [0, 8, 5],
  ]; // [days ago, recipe index, rating]
  for (const [daysAgo, idx, rating] of plan) {
    const recipe = recipes[idx % recipes.length];
    const cookedAt = new Date(Date.now() - daysAgo * 86400000);
    await store(req).logCook(recipe, { rating, note: 'Demo cook', cookedAt });
  }
  res.status(201).json({ added: plan.length });
}));

module.exports = router;

// Validation + sanitizing middleware. Cleans the request body and puts the
// safe version on req.clean so routes never touch raw user input.

const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const FLAVORS = ['sweet', 'salty', 'sour', 'spicy', 'umami', 'bitter'];

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v, min, max, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};

function validateRecipe(req, res, next) {
  const b = req.body || {};
  const errors = [];

  const title = str(b.title, 100);
  const cuisine = str(b.cuisine, 40);
  if (!title) errors.push('Title is required.');
  if (!cuisine) errors.push('Cuisine is required.');

  const ingredients = (Array.isArray(b.ingredients) ? b.ingredients : [])
    .map((i) => ({
      amount: i && i.amount !== '' && i.amount != null ? num(i.amount, 0, 10000, null) : null,
      unit: str(i && i.unit, 20),
      item: str(i && i.item, 60).toLowerCase(),
    }))
    .filter((i) => i.item)
    .slice(0, 40);
  if (!ingredients.length) errors.push('Add at least one ingredient.');

  const rawSteps = Array.isArray(b.steps) ? b.steps : String(b.steps || '').split('\n');
  const steps = rawSteps.map((s) => str(s, 500)).filter(Boolean).slice(0, 30);
  if (!steps.length) errors.push('Add at least one step.');

  const difficulty = DIFFICULTIES.includes(b.difficulty) ? b.difficulty : 'Easy';
  if (b.difficulty && !DIFFICULTIES.includes(b.difficulty)) errors.push('Difficulty must be Easy, Medium or Hard.');

  if (errors.length) return res.status(400).json({ error: 'Validation failed', details: errors });

  const flavor = {};
  FLAVORS.forEach((f) => { flavor[f] = num(b.flavor && b.flavor[f], 0, 10, 0); });

  const n = b.nutrition || {};
  req.clean = {
    title,
    cuisine,
    country: str(b.country, 60),
    emoji: str(b.emoji, 8) || '🍽️',
    time: num(b.time, 1, 1440, 30),
    servings: Math.round(num(b.servings, 1, 50, 4)),
    difficulty,
    story: str(b.story, 600),
    tags: (Array.isArray(b.tags) ? b.tags : String(b.tags || '').split(','))
      .map((t) => str(t, 24).toLowerCase()).filter(Boolean).slice(0, 8),
    ingredients,
    steps,
    nutrition: {
      calories: num(n.calories, 0, 5000, 0),
      protein: num(n.protein, 0, 500, 0),
      carbs: num(n.carbs, 0, 500, 0),
      fat: num(n.fat, 0, 500, 0),
    },
    flavor,
  };
  next();
}

function validateCook(req, res, next) {
  const b = req.body || {};
  const rating = b.rating == null || b.rating === '' ? null : Math.round(num(b.rating, 1, 5, NaN));
  if (Number.isNaN(rating)) return res.status(400).json({ error: 'Rating must be 1-5.' });
  req.clean = { rating, note: str(b.note, 280) };
  next();
}

module.exports = { validateRecipe, validateCook, FLAVORS };

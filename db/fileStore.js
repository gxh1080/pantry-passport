// JSON-file storage for local development (no database setup needed).
// Note: on Render's free tier the disk resets on redeploy, so use MongoDB there.

const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const FILE = process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'db.json');
let data = { recipes: [], cooks: [] };

async function save() {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, FILE); // atomic replace so a crash never leaves half a file
}

const clone = (o) => (o ? JSON.parse(JSON.stringify(o)) : null);
const now = () => new Date().toISOString();

function matches(r, { q, cuisine, maxTime, difficulty }) {
  if (cuisine && r.cuisine !== cuisine) return false;
  if (difficulty && r.difficulty !== difficulty) return false;
  if (maxTime && r.time > maxTime) return false;
  if (q) {
    const needle = q.toLowerCase();
    const hay = [r.title, r.cuisine, ...(r.tags || []), ...r.ingredients.map((i) => i.item)].join(' ').toLowerCase();
    if (!hay.includes(needle)) return false;
  }
  return true;
}

module.exports = {
  kind: 'json-file',

  async init(seed) {
    try {
      data = JSON.parse(await fs.readFile(FILE, 'utf8'));
    } catch {
      data = { recipes: [], cooks: [] };
    }
    if (!data.recipes.length) {
      data.recipes = seed.map((r) => ({
        id: crypto.randomUUID(), ...r, userCreated: false,
        cookCount: 0, ratingSum: 0, ratingCount: 0, createdAt: now(), updatedAt: now(),
      }));
      await save();
      console.log(`Seeded ${seed.length} recipes`);
    }
  },

  async listRecipes(filter = {}) {
    return clone(data.recipes.filter((r) => matches(r, filter)));
  },

  async getRecipe(id) {
    return clone(data.recipes.find((r) => r.id === id));
  },

  async createRecipe(input) {
    const recipe = {
      id: crypto.randomUUID(), ...input, userCreated: true,
      cookCount: 0, ratingSum: 0, ratingCount: 0, createdAt: now(), updatedAt: now(),
    };
    data.recipes.push(recipe);
    await save();
    return clone(recipe);
  },

  async updateRecipe(id, input) {
    const r = data.recipes.find((x) => x.id === id);
    if (!r) return null;
    Object.assign(r, input, { updatedAt: now() });
    await save();
    return clone(r);
  },

  async deleteRecipe(id) {
    const before = data.recipes.length;
    data.recipes = data.recipes.filter((r) => r.id !== id);
    if (data.recipes.length === before) return false;
    await save();
    return true;
  },

  async logCook(recipe, { rating, note, cookedAt }) {
    const cook = {
      id: crypto.randomUUID(), recipeId: recipe.id, recipeTitle: recipe.title, cuisine: recipe.cuisine,
      emoji: recipe.emoji, rating: rating || null, note: note || '',
      cookedAt: cookedAt ? new Date(cookedAt).toISOString() : now(),
    };
    data.cooks.push(cook);
    const r = data.recipes.find((x) => x.id === recipe.id);
    r.cookCount += 1;
    if (rating) { r.ratingSum += rating; r.ratingCount += 1; }
    await save();
    return clone(cook);
  },

  async listCooks() {
    return clone([...data.cooks].sort((a, b) => new Date(a.cookedAt) - new Date(b.cookedAt)));
  },

  async clearCooks() {
    data.cooks = [];
    data.recipes.forEach((r) => { r.cookCount = 0; r.ratingSum = 0; r.ratingCount = 0; });
    await save();
  },
};

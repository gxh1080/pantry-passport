const mongoose = require('mongoose');

// ---------- Schemas ----------
const ingredientSchema = new mongoose.Schema(
  { amount: Number, unit: String, item: { type: String, required: true } },
  { _id: false }
);

const recipeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    cuisine: { type: String, required: true, trim: true },
    country: String,
    emoji: { type: String, default: '🍽️' },
    time: { type: Number, min: 1 },
    servings: { type: Number, min: 1 },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Easy' },
    story: String,
    tags: [String],
    ingredients: [ingredientSchema],
    steps: [String],
    nutrition: { calories: Number, protein: Number, carbs: Number, fat: Number },
    flavor: { sweet: Number, salty: Number, sour: Number, spicy: Number, umami: Number, bitter: Number },
    userCreated: { type: Boolean, default: false },
    cookCount: { type: Number, default: 0 },
    ratingSum: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const cookSchema = new mongoose.Schema({
  recipeId: { type: String, required: true },
  recipeTitle: String,
  cuisine: String,
  emoji: String,
  rating: { type: Number, min: 1, max: 5 },
  note: String,
  cookedAt: { type: Date, default: Date.now },
});

const Recipe = mongoose.model('Recipe', recipeSchema);
const Cook = mongoose.model('Cook', cookSchema);

// Convert a lean Mongo doc into a plain object with a string `id`.
function plain(doc) {
  if (!doc) return null;
  const { _id, __v, ...rest } = doc;
  return { id: String(_id), ...rest };
}

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = {
  kind: 'mongodb',

  async connect(uri) {
    await mongoose.connect(uri);
    console.log('Connected to MongoDB');
  },

  async seedIfEmpty(seed) {
    if ((await Recipe.countDocuments()) === 0) {
      await Recipe.insertMany(seed);
      console.log(`Seeded ${seed.length} recipes`);
    }
  },

  async listRecipes({ q, cuisine, maxTime, difficulty } = {}) {
    const query = {};
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      query.$or = [{ title: rx }, { cuisine: rx }, { tags: rx }, { 'ingredients.item': rx }];
    }
    if (cuisine) query.cuisine = cuisine;
    if (difficulty) query.difficulty = difficulty;
    if (maxTime) query.time = { $lte: maxTime };
    const docs = await Recipe.find(query).sort({ createdAt: 1 }).lean();
    return docs.map(plain);
  },

  async getRecipe(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return plain(await Recipe.findById(id).lean());
  },

  async createRecipe(data) {
    const doc = await Recipe.create({ ...data, userCreated: true });
    return plain(doc.toObject());
  },

  async updateRecipe(id, data) {
    if (!mongoose.isValidObjectId(id)) return null;
    return plain(await Recipe.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean());
  },

  async deleteRecipe(id) {
    if (!mongoose.isValidObjectId(id)) return false;
    return Boolean(await Recipe.findByIdAndDelete(id));
  },

  async logCook(recipe, { rating, note, cookedAt }) {
    const cook = await Cook.create({
      recipeId: recipe.id, recipeTitle: recipe.title, cuisine: recipe.cuisine, emoji: recipe.emoji,
      rating: rating || undefined, note, cookedAt: cookedAt || new Date(),
    });
    const inc = { cookCount: 1 };
    if (rating) { inc.ratingSum = rating; inc.ratingCount = 1; }
    await Recipe.updateOne({ _id: recipe.id }, { $inc: inc });
    return plain(cook.toObject());
  },

  async listCooks() {
    return (await Cook.find().sort({ cookedAt: 1 }).lean()).map(plain);
  },

  async clearCooks() {
    await Cook.deleteMany({});
    await Recipe.updateMany({}, { cookCount: 0, ratingSum: 0, ratingCount: 0 });
  },
};

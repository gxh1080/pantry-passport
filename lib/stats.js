// Pure functions that turn recipes + cook logs into the numbers behind the
// charts, passport stamps, XP levels, streaks and badges.

const FLAVORS = ['sweet', 'salty', 'sour', 'spicy', 'umami', 'bitter'];
const LEVEL_TITLES = ['Kitchen Rookie', 'Line Cook', 'Sous Chef', 'Head Chef', 'Executive Chef', 'Globe-Trotting Legend'];

// "YYYY-MM-DD" in the user's local time (tzOffset = minutes from Date#getTimezoneOffset()).
const dayKey = (date, tzOffset) => new Date(new Date(date).getTime() - tzOffset * 60000).toISOString().slice(0, 10);
const addDays = (key, n) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const round1 = (n) => Math.round(n * 10) / 10;

function averageFlavor(list) {
  const out = {};
  FLAVORS.forEach((f) => {
    out[f] = list.length ? round1(list.reduce((s, r) => s + ((r.flavor && r.flavor[f]) || 0), 0) / list.length) : 0;
  });
  return out;
}

function streaks(dayKeys, todayKey) {
  const days = new Set(dayKeys);
  // current streak: counts back from today (or yesterday, so it doesn't "break" before you cook today)
  let cursor = days.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let current = 0;
  while (days.has(cursor)) { current += 1; cursor = addDays(cursor, -1); }
  // longest streak ever
  const sorted = [...days].sort();
  let longest = 0; let run = 0; let prev = null;
  sorted.forEach((k) => {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = k;
  });
  return { current, longest };
}

function computeStats(recipes, cooks, tzOffset = 0) {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const todayKey = dayKey(new Date(), tzOffset);
  const libraryCuisines = [...new Set(recipes.map((r) => r.cuisine))].sort();

  // --- passport stamps: one per cuisine ---
  const firstCooked = {};
  const cooksByCuisine = {};
  cooks.forEach((c) => {
    cooksByCuisine[c.cuisine] = (cooksByCuisine[c.cuisine] || 0) + 1;
    if (!firstCooked[c.cuisine]) firstCooked[c.cuisine] = c.cookedAt;
  });
  const allCuisines = [...new Set([...libraryCuisines, ...Object.keys(cooksByCuisine)])].sort();
  const stamps = allCuisines.map((cuisine) => {
    const sample = recipes.find((r) => r.cuisine === cuisine);
    return {
      cuisine,
      country: sample ? sample.country : '',
      emoji: sample ? sample.emoji : '🍽️',
      stamped: Boolean(firstCooked[cuisine]),
      firstCooked: firstCooked[cuisine] || null,
      count: cooksByCuisine[cuisine] || 0,
    };
  });
  const cuisinesCooked = stamps.filter((s) => s.stamped).length;

  // --- activity: last 14 days ---
  const perDay = {};
  cooks.forEach((c) => { const k = dayKey(c.cookedAt, tzOffset); perDay[k] = (perDay[k] || 0) + 1; });
  const activity = [];
  for (let i = 13; i >= 0; i -= 1) {
    const k = addDays(todayKey, -i);
    activity.push({ date: k, count: perDay[k] || 0 });
  }
  const streak = streaks(Object.keys(perDay), todayKey);

  // --- taste profile + nutrition of what you actually cooked ---
  const cookedRecipes = cooks.map((c) => byId.get(c.recipeId)).filter(Boolean);
  const tasteProfile = averageFlavor(cookedRecipes);
  const macros = cookedRecipes.reduce(
    (m, r) => ({
      protein: m.protein + (r.nutrition.protein || 0),
      carbs: m.carbs + (r.nutrition.carbs || 0),
      fat: m.fat + (r.nutrition.fat || 0),
      calories: m.calories + (r.nutrition.calories || 0),
    }),
    { protein: 0, carbs: 0, fat: 0, calories: 0 }
  );

  // --- XP + level ---
  const ratings = cooks.filter((c) => c.rating).length;
  const authored = recipes.filter((r) => r.userCreated).length;
  const xp = cooks.length * 10 + cuisinesCooked * 25 + ratings * 2 + authored * 15;
  const levelIndex = Math.floor(xp / 100);
  const level = {
    number: levelIndex + 1,
    title: LEVEL_TITLES[Math.min(levelIndex, LEVEL_TITLES.length - 1)],
    xp,
    progress: xp % 100, // XP into the current level (100 per level)
  };

  // --- badges ---
  const badges = [
    { id: 'first-bite', icon: '🍴', name: 'First Bite', desc: 'Log your first cook', earned: cooks.length >= 1 },
    { id: 'home-cook', icon: '🏠', name: 'Home Cook', desc: 'Cook 5 meals', earned: cooks.length >= 5 },
    { id: 'heat-seeker', icon: '🔥', name: 'Heat Seeker', desc: 'Cook a dish with spice 7+', earned: cookedRecipes.some((r) => r.flavor.spicy >= 7) },
    { id: 'critic', icon: '⭐', name: 'Food Critic', desc: 'Rate 5 cooks', earned: ratings >= 5 },
    { id: 'streak-3', icon: '📅', name: 'On a Roll', desc: 'Cook 3 days in a row', earned: streak.longest >= 3 },
    { id: 'globetrotter', icon: '🌍', name: 'Globetrotter', desc: 'Stamp 5 cuisines', earned: cuisinesCooked >= 5 },
    { id: 'author', icon: '✍️', name: 'Recipe Author', desc: 'Add your own recipe', earned: authored >= 1 },
    { id: 'world-tour', icon: '🏆', name: 'World Tour', desc: 'Stamp every cuisine', earned: allCuisines.length > 0 && cuisinesCooked === allCuisines.length },
  ];

  // --- library-wide numbers (used on the home page story) ---
  const cuisineFlavor = libraryCuisines.map((cuisine) => ({
    cuisine,
    flavor: averageFlavor(recipes.filter((r) => r.cuisine === cuisine)),
  }));

  const topRecipes = [...recipes]
    .filter((r) => r.cookCount > 0)
    .sort((a, b) => b.cookCount - a.cookCount)
    .slice(0, 5)
    .map((r) => ({ id: r.id, title: r.title, emoji: r.emoji, cookCount: r.cookCount }));

  return {
    totals: { recipes: recipes.length, cooks: cooks.length, cuisinesCooked, cuisines: allCuisines.length, ratings, authored },
    level,
    streak,
    stamps,
    cooksByCuisine,
    activity,
    tasteProfile,
    macros,
    badges,
    topRecipes,
    cuisineFlavor,
    recentCooks: [...cooks].reverse().slice(0, 8),
  };
}

module.exports = { computeStats, FLAVORS };

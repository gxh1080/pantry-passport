# 🛂 Pantry Passport

**Travel the world from your kitchen.** Pantry Passport is a recipe website where every dish you cook stamps a "culinary passport" for its cuisine. Recipes come with flavor fingerprints, nutrition charts and a step-by-step cook mode. Your passport tracks stamps, XP levels, cooking streaks, badges and your personal taste profile.

**Stack:** Node.js · Express · MongoDB (Mongoose) · Chart.js · HTML/CSS/vanilla JS · deployed on Render

**Live site:** `https://<your-app>.onrender.com` *(add your link after deploying)*

---

## Features

| Area | What it does |
|---|---|
| **Home (storytelling)** | A scrolling three-chapter story: (1) an interactive radar that compares the "flavor fingerprint" of up to 3 cuisines, (2) a clickable bubble chart of cook time vs. calories (bubble size = spice), (3) a recipe of the day. The written insights are generated from the data. |
| **Recipes** | Search, cuisine, max-time slider, difficulty, sorting and favorites. Filters are saved in the URL so links can be shared. |
| **Pantry matcher** | Type what's in your fridge and recipes are ranked by % match, with the missing ingredients listed. |
| **Recipe page** | Servings scaler (amounts recalculate as fractions), ingredient checklist, flavor radar compared to the cuisine average, and a macro doughnut chart. |
| **Cook mode** | A full-screen step-by-step view. Steps that mention a time get a built-in countdown timer. Arrow keys work. |
| **"I cooked this"** | Log a cook with a 1–5 star rating and a note. You earn XP, and a new cuisine earns a passport stamp. |
| **My Passport (dashboard)** | Level and XP bar, stamps, 8 badges, day streak, and charts: 14-day activity, meals by cuisine, your taste profile and the macros you've cooked. |
| **Add / Edit / Delete** | Full CRUD with a dynamic ingredient list and flavor sliders with a live radar preview. |
| **Personalization** | Chef name, favorites and pantry are saved in the browser (localStorage). |

---

## Run it locally

```bash
git clone https://github.com/<your-username>/pantry-passport.git
cd pantry-passport
npm install
cp .env.example .env      # add your MongoDB URI (or leave it blank)
npm run dev               # http://localhost:3000
```

If `MONGODB_URI` is blank, the app stores data in `data/db.json`, so you can develop without a database. The 12 starter recipes are seeded automatically the first time it runs.

## Set up MongoDB Atlas (free)

1. Create a free account at mongodb.com/atlas and create a free **M0** cluster.
2. **Database Access** → add a user with a password.
3. **Network Access** → add `0.0.0.0/0` so Render can connect.
4. **Connect → Drivers** → copy the connection string, put in your password, and add `/pantry-passport` before the `?`.
5. Paste it into `.env` as `MONGODB_URI=...`.

## Deploy to Render

1. Push this repo to GitHub.
2. On render.com: **New → Web Service** → connect the repo.
3. Build command `npm install`, start command `npm start`, instance type **Free**.
4. Under **Environment**, add `MONGODB_URI` with your Atlas string.
5. Deploy. Check `https://<your-app>.onrender.com/api/health`: it should say `"store":"mongodb"`.

> Render's free disk is wiped on every deploy, so always set `MONGODB_URI` in production. That's what makes the data persist.

---

## Project structure

```
server.js              Express setup: middleware, routes, 404s, error handler
routes/recipes.js      Recipe CRUD + cook logging
routes/stats.js        Passport stats, reset, demo data
middleware/            logger, validation/sanitizing, error handling
lib/stats.js           XP, levels, streaks, badges, chart data (pure functions)
db/                    MongoDB store, JSON-file store, seed recipes
public/                HTML pages, CSS, front-end JS
```

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Server + storage status |
| GET | `/api/recipes?q=&cuisine=&maxTime=&difficulty=&sort=` | List/filter recipes |
| GET | `/api/recipes/cuisines` | Cuisines with counts |
| GET | `/api/recipes/:id` | One recipe |
| POST | `/api/recipes` | Create (validated) |
| PUT | `/api/recipes/:id` | Update (validated) |
| DELETE | `/api/recipes/:id` | Delete |
| POST | `/api/recipes/:id/cook` | Log a cook `{ rating, note }` → stamp + XP |
| GET | `/api/stats?tz=` | Passport: stamps, badges, streak, chart data |
| POST | `/api/stats/demo` | Add two weeks of sample cooks (for demos) |
| DELETE | `/api/stats/cooks` | Reset the passport |

**Middleware:** request logger (method, URL, status, response time) · JSON body parser · static files with clean URLs (`/recipes` → `recipes.html`) · validation/sanitizing for recipes and cooks · JSON 404 for the API · HTML 404 page · central error handler.

---

## Rubric map

| Criterion | Where to find it |
|---|---|
| Interface design | Semantic tags (`header`, `nav`, `main`, `section`, `article`, `aside`, `figure`, `figcaption`, `dialog`, `fieldset`, `time`, `output`), skip link, ARIA labels, responsive breakpoints at 960px and 680px, mobile menu, reduced-motion support |
| Express basics | `server.js`, `routes/`, `middleware/` |
| Deployment | `render.yaml`, steps above |
| Database integration | `db/mongoStore.js`: `Recipe` and `Cook` collections; ratings and cook counts persist |
| Visualization | 9 Chart.js charts across 4 pages: radar, bubble, doughnut, bar, polar area |
| Storytelling | Home page chapters with data-driven insight text; passport "travel" theme throughout |
| Innovation | Gamification (XP, levels, stamps, badges, streaks), pantry matcher, cook mode with auto-timers, servings scaler, personalization |
| Originality | Recipes as a travel journal, with each cuisine's taste visualized as a fingerprint |

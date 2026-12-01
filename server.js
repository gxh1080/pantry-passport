// Pantry Passport - Express server
// Serves the static front end (public/) and a JSON REST API (/api/*).

require('dotenv').config();
const path = require('path');
const express = require('express');

const { initStore } = require('./db');
const logger = require('./middleware/logger');
const { apiNotFound, pageNotFound, errorHandler } = require('./middleware/errors');

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- Middleware ----------
app.use(logger);                                  // custom request logger
app.use(express.json({ limit: '100kb' }));        // parse JSON bodies
app.use(express.urlencoded({ extended: false }));  // parse form bodies
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] })); // /recipes -> recipes.html

// ---------- API routes ----------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, store: req.app.locals.store.kind, time: new Date().toISOString() });
});
app.use('/api/recipes', require('./routes/recipes'));
app.use('/api/stats', require('./routes/stats'));

// ---------- 404s + errors ----------
app.use('/api', apiNotFound);   // unknown API route -> JSON 404
app.use(pageNotFound);          // unknown page -> 404.html
app.use(errorHandler);          // central error handler

// ---------- Start ----------
initStore()
  .then((store) => {
    app.locals.store = store;
    app.listen(PORT, () => {
      console.log(`Pantry Passport running on http://localhost:${PORT} (storage: ${store.kind})`);
    });
  })
  .catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
  });

module.exports = app;

// Picks the storage engine.
//  - MONGODB_URI set  -> MongoDB (use this on Render so data survives restarts)
//  - otherwise        -> local JSON file (handy for development, no setup)
// Both stores expose the same functions, so routes don't care which one runs.

const seed = require('./seed-data');

async function initStore() {
  if (process.env.MONGODB_URI) {
    const store = require('./mongoStore');
    await store.connect(process.env.MONGODB_URI);
    await store.seedIfEmpty(seed);
    return store;
  }
  console.warn('MONGODB_URI not set - using local JSON file storage (data/db.json).');
  const store = require('./fileStore');
  await store.init(seed);
  return store;
}

module.exports = { initStore };

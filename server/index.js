const offline = process.argv.includes('--offline');
const path = require('node:path');
const offlineClient = path.resolve(__dirname, '../client/dist-offline');

// .env lives at the project root (one level up from server/), not inside server/ itself —
// the default dotenv.config() looks in process.cwd(), which is wrong when this is launched
// via `node index.js` from inside server/.
if (!offline) require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const tracksRouter = require('./routes/tracks');
const ghostsRouter = require('./routes/ghosts');
const worldRouter = require('./routes/world');
const customTrackRouter = require('./routes/customTrack');

const app = express();
if (!offline) app.use(cors());
if (offline) {
  app.use((_req, res, next) => {
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'");
    next();
  });
}
app.use(express.json());

app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/tracks', tracksRouter);
app.use('/api/ghosts', ghostsRouter);
app.use('/api/world', worldRouter);
app.use('/api/routes', customTrackRouter(offline ? undefined : require('./liveTraffic').refreshLiveTrafficInBackground));
if (offline) {
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Unavailable in offline playtest' }));
  app.use(express.static(offlineClient));
} else {
  app.use('/api/steward', require('./routes/steward'));
  app.use('/api/live', require('./routes/live'));
}

// Cloud hosts (Render, Fly.io, Railway, etc.) assign a port at runtime via $PORT and
// require the app to listen on it — 3001 stays as the local dev fallback.
const PORT = offline ? 3173 : process.env.PORT || 3001;
if (offline && !require('node:fs').existsSync(path.join(offlineClient, 'index.html'))) {
  throw new Error('Build the offline client first: npm run build:offline --prefix client');
}
app.listen(PORT, offline ? '127.0.0.1' : undefined, () => {
  console.log(`Server running on port ${PORT}`);
  if (!offline) require('./liveTraffic').refreshLiveTrafficInBackground();
});

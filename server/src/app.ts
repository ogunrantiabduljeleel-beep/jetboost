import express from 'express';
import cookie from 'cookie-parser';
import auth from './routes/auth';
import businesses from './routes/businesses';
import ads from './routes/ads';
import favourites from './routes/favourites';
import social from './routes/social';
import admin from './routes/admin';
import system from './routes/system';
import pages from './routes/public';

export const app = express();
app.set('trust proxy', 1);
// Once you own a domain, set CANONICAL_HOST (for example jetboost.com) and the old onrender.com address redirects to it.
const canon = process.env.CANONICAL_HOST;
app.use((q, r, n) => { if (canon && q.hostname !== canon && q.path !== '/healthz') return r.redirect(301, `https://${canon}${q.originalUrl}`); n(); });
app.use(express.json({ limit: '2mb' })); app.use(cookie());
app.use((q, r, n) => { r.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' }); n(); });
app.param('id', (q, r, n, v) => /^\d+$/.test(v) ? n() : r.status(404).json({ error: 'Not found' }));

// API routes
auth(app); businesses(app); ads(app); favourites(app); social(app); admin(app); system(app);
app.use('/api', (q, r) => r.status(404).json({ error: 'Not found' }));
// Public pages and the built React app (must come after the API)
pages(app);
app.use((e: any, q: any, r: any, n: any) => {
  if (e.status === 413 || e.type === 'entity.too.large') return r.status(413).json({ error: 'That upload is too large. Use a smaller image.' });
  if (e.type === 'entity.parse.failed') return r.status(400).json({ error: 'Bad request' });
  console.error(e); r.status(500).json({ error: 'Something went wrong' });
});


import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import postsRouter from './routes/posts.js';
import { optionalAuth } from './middleware/auth.js';

export function createRateLimiter({ windowMs = 60_000, max = 120 } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) return next();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) hits.clear();

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - recent.length)));
    if (recent.length > max) {
      return res.status(429).json({ message: 'Too many requests. Please slow down.' });
    }
    next();
  };
}

const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(cors({ origin: process.env.FRONTEND_URL?.split(',') || true }));
app.use(express.json({ limit: '6mb' }));
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}
app.use(createRateLimiter());
app.use(optionalAuth);

app.get('/api/health', (_, res) => res.json({ status: 'ok' }));
app.use('/api', postsRouter);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

export default app;

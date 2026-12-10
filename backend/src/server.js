import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import postsRouter from './routes/posts.js';
import { optionalAuth } from './middleware/auth.js';

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL?.split(',') || true }));
app.use(express.json({ limit: '5mb' }));
app.use(morgan('dev'));
app.use(optionalAuth);

app.get('/api/health', (_, res) => res.json({ status: 'ok' }));
app.use('/api', postsRouter);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Limit API running on :${port}`));


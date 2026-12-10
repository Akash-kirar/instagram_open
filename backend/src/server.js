import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import postsRouter from './routes/posts.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(morgan('dev'));

app.get('/api/health', (_, res) => res.json({ status: 'ok' }));
app.use('/api', postsRouter);

app.listen(process.env.PORT || 5000, () => console.log('Pixora API running on :5000'));

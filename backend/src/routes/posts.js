import { Router } from 'express';
import { addComment, createPost, getFeed, toggleLike, toggleSave } from '../controllers/postsController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.get('/feed', getFeed);
router.post('/posts', requireAuth, createPost);
router.patch('/posts/:id/like', requireAuth, toggleLike);
router.patch('/posts/:id/save', requireAuth, toggleSave);
router.post('/posts/:id/comments', requireAuth, addComment);

export default router;

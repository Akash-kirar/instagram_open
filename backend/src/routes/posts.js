import { Router } from 'express';
import { addComment, createPost, getFeed, toggleLike, toggleSave } from '../controllers/postsController.js';

const router = Router();
router.get('/feed', getFeed);
router.post('/posts', createPost);
router.patch('/posts/:id/like', toggleLike);
router.patch('/posts/:id/save', toggleSave);
router.post('/posts/:id/comments', addComment);

export default router;

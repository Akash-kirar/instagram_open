import { Router } from 'express';
import { askAi, suggestCaption } from '../controllers/aiController.js';
import {
  addComment,
  createPost,
  deleteComment,
  deletePost,
  getFeed,
  getFollowing,
  getProfile,
  toggleCommentLike,
  toggleFollowCreator,
  toggleLike,
  toggleSave,
  updatePost,
  updateProfile,
} from '../controllers/postsController.js';
import {
  deleteNoteById,
  getChats,
  getSafetyPrefs,
  listNotes,
  listNotifications,
  markChatRead,
  purgeNotifications,
  readNotifications,
  saveInterests,
  saveNote,
  sendChatMessage,
  submitReport,
  toggleBlockCreator,
} from '../controllers/socialController.js';

const router = Router();
router.get('/feed', getFeed);
router.post('/posts', createPost);
router.patch('/posts/:id', updatePost);
router.delete('/posts/:id', deletePost);
router.patch('/posts/:id/like', toggleLike);
router.patch('/posts/:id/save', toggleSave);
router.post('/posts/:id/comments', addComment);
router.patch('/posts/:id/comments/:commentId/like', toggleCommentLike);
router.delete('/posts/:id/comments/:commentId', deleteComment);
router.get('/profile', getProfile);
router.patch('/profile', updateProfile);
router.get('/following', getFollowing);
router.post('/following/toggle', toggleFollowCreator);
router.get('/chats', getChats);
router.post('/chats/:chatId/messages', sendChatMessage);
router.patch('/chats/:chatId/read', markChatRead);
router.get('/notes', listNotes);
router.post('/notes', saveNote);
router.patch('/notes/:id', saveNote);
router.delete('/notes/:id', deleteNoteById);
router.get('/safety', getSafetyPrefs);
router.post('/reports', submitReport);
router.post('/blocks/toggle', toggleBlockCreator);
router.post('/interests', saveInterests);
router.get('/notifications', listNotifications);
router.post('/notifications/read', readNotifications);
router.delete('/notifications', purgeNotifications);
router.post('/ask-ai', askAi);
router.post('/ai-caption', suggestCaption);

export default router;

import { posts, user } from '../data/store.js';

export function getFeed(_, res) { res.json(posts); }

export function createPost(req, res) {
  const { caption, image, location = '', tags = [] } = req.body;
  if (!caption?.trim() || !image?.trim()) return res.status(400).json({ message: 'Caption and image are required.' });
  const post = { id: crypto.randomUUID(), author: user, location, caption, image, tags, likes: 0, comments: 0, isLiked: false, isSaved: false, createdAt: 'Just now', commentList: [] };
  posts.unshift(post);
  return res.status(201).json(post);
}

function findPost(id) { return posts.find((post) => post.id === id); }

export function toggleLike(req, res) {
  const post = findPost(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  post.isLiked = !post.isLiked;
  post.likes += post.isLiked ? 1 : -1;
  return res.json(post);
}

export function toggleSave(req, res) {
  const post = findPost(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  post.isSaved = !post.isSaved;
  return res.json(post);
}

export function addComment(req, res) {
  const post = findPost(req.params.id);
  if (!post || !req.body.text?.trim()) return res.status(400).json({ message: 'Valid comment required' });
  const comment = { id: crypto.randomUUID(), name: user.name, text: req.body.text.trim(), time: 'Just now' };
  post.comments += 1;
  post.commentList.push(comment);
  return res.status(201).json(comment);
}

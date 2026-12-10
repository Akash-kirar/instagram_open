import { dbForToken, publicDb } from '../config/supabase.js';

function fail(res, error, status = 500) {
  console.error(error);
  return res.status(status).json({ message: error?.message || 'Database request failed.' });
}

function timeAgo(value) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

async function ensureProfile(db, user) {
  const { data: existing } = await db.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (existing) return existing;
  const name = (user.user_metadata?.name || user.email?.split('@')[0] || 'Pixora User').trim();
  const handle = `${name.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 18) || 'user'}_${user.id.slice(0, 5)}`;
  const { data, error } = await db.from('profiles').insert({
    id: user.id, name, handle, avatar_url: user.user_metadata?.avatar_url || null,
    bio: 'Exploring and sharing moments on Pixora.',
  }).select().single();
  if (error) throw error;
  return data;
}

async function buildFeed(db, userId = null) {
  const { data: rows, error } = await db.from('posts').select(`
    id, slug, caption, image_url, location, tags, created_at,
    author:profiles!posts_author_id_fkey(id,name,handle,avatar_url),
    comment_list:comments(id,body,created_at,author:profiles!comments_author_id_fkey(id,name,avatar_url)),
    post_likes(profile_id)
  `).order('created_at', { ascending: false });
  if (error) throw error;

  let saved = new Set();
  if (userId) {
    const { data: savedRows } = await db.from('saved_posts').select('post_id').eq('profile_id', userId);
    saved = new Set((savedRows || []).map((row) => row.post_id));
  }
  return rows.map((row) => ({
    id: row.id, slug: row.slug,
    author: { ...row.author, avatar: row.author?.avatar_url },
    location: row.location || '', createdAt: timeAgo(row.created_at), caption: row.caption,
    image: row.image_url, tags: row.tags || [], likes: row.post_likes?.length || 0,
    comments: row.comment_list?.length || 0,
    isLiked: Boolean(userId && row.post_likes?.some((like) => like.profile_id === userId)),
    isSaved: saved.has(row.id),
    commentList: (row.comment_list || []).sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).map((comment) => ({
      id: comment.id, name: comment.author?.name || 'Pixora user', avatar: comment.author?.avatar_url,
      text: comment.body, time: timeAgo(comment.created_at),
    })),
  }));
}

export async function getFeed(req, res) {
  try {
    const db = req.accessToken ? dbForToken(req.accessToken) : publicDb;
    return res.json(await buildFeed(db, req.user?.id));
  } catch (error) { return fail(res, error); }
}

export async function createPost(req, res) {
  const { caption, image, location = '', tags = [] } = req.body;
  if (!caption?.trim() || !image?.trim()) return res.status(400).json({ message: 'Caption and image are required.' });
  if (caption.trim().length > 500) return res.status(400).json({ message: 'Caption must be 500 characters or fewer.' });
  if (!/^https:\/\//i.test(image) && !/^data:image\/(jpeg|png|webp|gif);base64,/i.test(image)) {
    return res.status(400).json({ message: 'Only HTTPS image URLs or supported image uploads are allowed.' });
  }
  // A 1 MB file becomes about 1.34 MB when represented as a base64 data URL.
  if (image.startsWith('data:') && image.length > 1_400_000) {
    return res.status(413).json({ message: 'Image upload exceeds the 1 MB limit.' });
  }
  try {
    const db = dbForToken(req.accessToken);
    const profile = await ensureProfile(db, req.user);
    const slug = `${profile.handle}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const { data, error } = await db.from('posts').insert({
      slug, author_id: req.user.id, caption: caption.trim(), image_url: image.trim(),
      location: location.trim(), tags: Array.isArray(tags) ? tags.slice(0, 12) : [],
    }).select('id').single();
    if (error) return fail(res, error, 400);
    const feed = await buildFeed(db, req.user.id);
    return res.status(201).json(feed.find((post) => post.id === data.id));
  } catch (error) { return fail(res, error); }
}

async function toggleRelation(req, res, table) {
  try {
    const db = dbForToken(req.accessToken);
    await ensureProfile(db, req.user);
    const match = { post_id: req.params.id, profile_id: req.user.id };
    const { data, error } = await db.from(table).select('post_id').match(match).maybeSingle();
    if (error) return fail(res, error, 400);
    const result = data ? await db.from(table).delete().match(match) : await db.from(table).insert(match);
    if (result.error) return fail(res, result.error, 400);
    return res.json({ active: !data });
  } catch (error) { return fail(res, error); }
}

export const toggleLike = (req, res) => toggleRelation(req, res, 'post_likes');
export const toggleSave = (req, res) => toggleRelation(req, res, 'saved_posts');

export async function addComment(req, res) {
  const text = req.body.text?.trim();
  if (!text) return res.status(400).json({ message: 'Valid comment required.' });
  try {
    const db = dbForToken(req.accessToken);
    const profile = await ensureProfile(db, req.user);
    const { data, error } = await db.from('comments').insert({
      post_id: req.params.id, author_id: req.user.id, body: text,
    }).select('id,body,created_at').single();
    if (error) return fail(res, error, 400);
    return res.status(201).json({ id: data.id, name: profile.name, avatar: profile.avatar_url, text: data.body, time: 'Just now' });
  } catch (error) { return fail(res, error); }
}


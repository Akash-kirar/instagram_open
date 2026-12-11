import { dbForToken, publicDb } from '../config/supabase.js';
import { posts as guestPosts, user as guestUser } from '../data/store.js';

const POSTS_BUCKET = 'post-images';
const MAX_IMAGE_BYTES = 1024 * 1024;
const createdGuestPosts = [];

function hasInvalidToken(req, res) {
  if (req.accessToken && !req.user) {
    res.status(401).json({ message: 'Please sign in to continue.' });
    return true;
  }
  return false;
}

function getAllGuestPosts() {
  return [...createdGuestPosts, ...guestPosts];
}

function findGuestPost(id) {
  return getAllGuestPosts().find((post) => post.id === id);
}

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
  const name = (user.user_metadata?.name || user.email?.split('@')[0] || 'Limit User').trim();
  const handle = `${name.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 18) || 'user'}_${user.id.slice(0, 5)}`;
  const { data, error } = await db.from('profiles').insert({
    id: user.id, name, handle, avatar_url: user.user_metadata?.avatar_url || null,
    bio: 'Exploring and sharing moments on Limit.',
  }).select().single();
  if (error) throw error;
  return data;
}

function readDataUrl(image) {
  const match = /^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i.exec(image);
  if (!match) return null;
  const content = match[2].replace(/\s/g, '');
  const buffer = Buffer.from(content, 'base64');
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
    const error = new Error('Image upload exceeds the 1 MB limit.');
    error.status = 413;
    throw error;
  }
  return {
    buffer,
    contentType: `image/${match[1].toLowerCase()}`,
    extension: match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase(),
  };
}

async function storeUploadedImage(db, userId, image) {
  const upload = readDataUrl(image);
  if (!upload) return image.trim();
  const path = `${userId}/${crypto.randomUUID()}.${upload.extension}`;
  const { error } = await db.storage.from(POSTS_BUCKET).upload(path, upload.buffer, {
    contentType: upload.contentType,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw error;
  const { data } = db.storage.from(POSTS_BUCKET).getPublicUrl(path);
  return data.publicUrl;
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
      id: comment.id, name: comment.author?.name || 'Limit user', avatar: comment.author?.avatar_url,
      text: comment.body, time: timeAgo(comment.created_at),
    })),
  }));
}

export async function getFeed(req, res) {
  try {
    const db = req.accessToken ? dbForToken(req.accessToken) : publicDb;
    const supabaseFeed = await buildFeed(db, req.user?.id);
    return res.json([...createdGuestPosts, ...supabaseFeed]);
  } catch (error) {
    if (!req.user) return res.json(getAllGuestPosts());
    return fail(res, error);
  }
}

export async function createPost(req, res) {
  if (hasInvalidToken(req, res)) return;
  const { caption, image, location = '', tags = [] } = req.body;
  if (!caption?.trim() || !image?.trim()) return res.status(400).json({ message: 'Caption and image are required.' });
  if (caption.trim().length > 500) return res.status(400).json({ message: 'Caption must be 500 characters or fewer.' });
  if (!/^https:\/\//i.test(image) && !/^data:image\/(jpeg|png|webp|gif);base64,/i.test(image)) {
    return res.status(400).json({ message: 'Only HTTPS image URLs or supported image uploads are allowed.' });
  }
  const normalizedTags = Array.isArray(tags) ? tags.slice(0, 12) : [];
  try {
    if (!req.user) {
      readDataUrl(image);
      const guestPost = {
        id: `guest-${crypto.randomUUID()}`,
        slug: `guest-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        author: guestUser,
        location: location.trim(),
        createdAt: 'Just now',
        caption: caption.trim(),
        image: image.trim(),
        tags: normalizedTags,
        likes: 0,
        comments: 0,
        isLiked: false,
        isSaved: false,
        commentList: [],
      };
      createdGuestPosts.unshift(guestPost);
      return res.status(201).json(guestPost);
    }
    const db = dbForToken(req.accessToken);
    const profile = await ensureProfile(db, req.user);
    const slug = `${profile.handle}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const imageUrl = await storeUploadedImage(db, req.user.id, image);
    const { data, error } = await db.from('posts').insert({
      slug, author_id: req.user.id, caption: caption.trim(), image_url: imageUrl,
      location: location.trim(), tags: normalizedTags,
    }).select('id').single();
    if (error) return fail(res, error, 400);
    const feed = await buildFeed(db, req.user.id);
    return res.status(201).json(feed.find((post) => post.id === data.id));
  } catch (error) { return fail(res, error, error.status || 500); }
}

async function toggleRelation(req, res, table) {
  if (hasInvalidToken(req, res)) return;
  try {
    if (!req.user) {
      const post = findGuestPost(req.params.id);
      if (!post) return res.status(404).json({ message: 'Post not found.' });
      const field = table === 'post_likes' ? 'isLiked' : 'isSaved';
      const active = !post[field];
      post[field] = active;
      if (table === 'post_likes') post.likes = Math.max(0, post.likes + (active ? 1 : -1));
      return res.json({ active });
    }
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
  if (hasInvalidToken(req, res)) return;
  const text = req.body.text?.trim();
  if (!text) return res.status(400).json({ message: 'Valid comment required.' });
  try {
    if (!req.user) {
      const post = findGuestPost(req.params.id);
      if (!post) return res.status(404).json({ message: 'Post not found.' });
      const created = {
        id: `comment-${crypto.randomUUID()}`,
        name: guestUser.name,
        avatar: guestUser.avatar,
        text,
        time: 'Just now',
      };
      post.commentList = [...(post.commentList || []), created];
      post.comments = (post.comments || 0) + 1;
      return res.status(201).json(created);
    }
    const db = dbForToken(req.accessToken);
    const profile = await ensureProfile(db, req.user);
    const { data, error } = await db.from('comments').insert({
      post_id: req.params.id, author_id: req.user.id, body: text,
    }).select('id,body,created_at').single();
    if (error) return fail(res, error, 400);
    return res.status(201).json({ id: data.id, name: profile.name, avatar: profile.avatar_url, text: data.body, time: 'Just now' });
  } catch (error) { return fail(res, error); }
}

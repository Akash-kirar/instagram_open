import net from 'node:net';
import { dbForToken, publicDb } from '../config/supabase.js';
import {
  addGuestPost,
  deleteGuestPost,
  findGuestPost,
  getAllGuestPosts,
  getGuestFollowing,
  getGuestProfile,
  isGuestOwnedPost,
  toggleGuestFollow,
  updateGuestPost,
  updateGuestProfile,
} from '../data/guestStore.js';

const POSTS_BUCKET = 'post-images';
const MAX_IMAGE_BYTES = 1024 * 1024;
const MAX_VIDEO_BYTES = 2 * 1024 * 1024;
const ALLOWED_FILTERS = new Set(['none', 'warm', 'bw', 'vivid', 'cool', 'vintage']);
const ALLOWED_VISIBILITIES = new Set(['Public', 'Followers only', 'Only me']);
const BLOCKED_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0']);

function normalizeFilter(value) {
  return typeof value === 'string' && ALLOWED_FILTERS.has(value) ? value : 'none';
}

function normalizeVisibility(value) {
  return typeof value === 'string' && ALLOWED_VISIBILITIES.has(value) ? value : 'Public';
}

function normalizeTags(tags) {
  if (!Array.isArray(tags)) return [];
  return tags
    .map((tag) => String(tag).trim().replace(/^#+/, '').slice(0, 32))
    .filter(Boolean)
    .slice(0, 12);
}

function isPrivateIp(host) {
  const clean = host.replace(/^\[|\]$/g, '');
  const version = net.isIP(clean);
  if (version === 4) {
    const parts = clean.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    return false;
  }
  if (version === 6) {
    const lower = clean.toLowerCase();
    return (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fe80:') ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('::ffff:127.') ||
      lower.startsWith('::ffff:10.') ||
      lower.startsWith('::ffff:192.168.')
    );
  }
  return false;
}

function isSafeHttpsImageUrl(value) {
  try {
    const parsed = new URL(value.trim());
    const host = parsed.hostname.toLowerCase();
    return (
      parsed.protocol === 'https:' &&
      Boolean(host) &&
      !BLOCKED_HOSTS.has(host) &&
      !host.endsWith('.local') &&
      !host.endsWith('.internal') &&
      !isPrivateIp(host)
    );
  } catch {
    return false;
  }
}

function isSafeWebsiteUrl(value) {
  if (!value) return '';
  const trimmed = String(value).trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href.slice(0, 200);
    }
    return '';
  } catch {
    return '';
  }
}

function hasInvalidToken(req, res) {
  if (req.accessToken && !req.user) {
    res.status(401).json({ message: 'Please sign in to continue.' });
    return true;
  }
  return false;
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
  const { data, error } = await db
    .from('profiles')
    .insert({
      id: user.id,
      name,
      handle,
      avatar_url: user.user_metadata?.avatar_url || null,
      bio: 'Exploring and sharing moments on Limit.',
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

function isVideoMedia(value = '', mediaType = '') {
  if (mediaType === 'video') return true;
  const trimmed = String(value).trim();
  if (/^data:video\/(mp4|webm|ogg|quicktime);base64,/i.test(trimmed)) return true;
  return /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(trimmed);
}

function readDataUrl(media) {
  const match =
    /^data:(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|ogg|quicktime));base64,([A-Za-z0-9+/=\s]+)$/i.exec(
      media,
    );
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const isVideo = mime.startsWith('video/');
  const subtype = isVideo ? match[3].toLowerCase() : match[2].toLowerCase();
  const content = match[4].replace(/\s/g, '');
  const buffer = Buffer.from(content, 'base64');
  const limitBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (!buffer.length || buffer.length > limitBytes) {
    const error = new Error(
      isVideo
        ? 'Video upload exceeds the 2 MB limit.'
        : 'Image upload exceeds the 1 MB limit.',
    );
    error.status = 413;
    throw error;
  }
  const extMap = { jpeg: 'jpg', quicktime: 'mov' };
  return {
    buffer,
    kind: isVideo ? 'video' : 'image',
    contentType: mime,
    extension: extMap[subtype] || subtype,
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
  const { data: rows, error } = await db
    .from('posts')
    .select(
      `
    id, slug, caption, image_url, location, tags, created_at,
    author:profiles!posts_author_id_fkey(id,name,handle,avatar_url),
    comment_list:comments(id,body,created_at,author:profiles!comments_author_id_fkey(id,name,avatar_url)),
    post_likes(profile_id)
  `,
    )
    .order('created_at', { ascending: false });
  if (error) throw error;

  let saved = new Set();
  if (userId) {
    const { data: savedRows } = await db
      .from('saved_posts')
      .select('post_id')
      .eq('profile_id', userId);
    saved = new Set((savedRows || []).map((row) => row.post_id));
  }
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    author: { ...row.author, avatar: row.author?.avatar_url },
    location: row.location || '',
    createdAt: timeAgo(row.created_at),
    caption: row.caption,
    image: row.image_url,
    mediaType: isVideoMedia(row.image_url) ? 'video' : 'image',
    filter: 'none',
    visibility: 'Public',
    tags: row.tags || [],
    likes: row.post_likes?.length || 0,
    comments: row.comment_list?.length || 0,
    isLiked: Boolean(userId && row.post_likes?.some((like) => like.profile_id === userId)),
    isSaved: saved.has(row.id),
    commentList: (row.comment_list || [])
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
      .map((comment) => ({
        id: comment.id,
        authorId: comment.author?.id || null,
        name: comment.author?.name || 'Limit user',
        avatar: comment.author?.avatar_url,
        text: comment.body,
        time: timeAgo(comment.created_at),
        likes: 0,
        isLiked: false,
        replies: [],
      })),
  }));
}

export async function getFeed(req, res) {
  try {
    const db = req.accessToken ? dbForToken(req.accessToken) : publicDb;
    const supabaseFeed = await buildFeed(db, req.user?.id);
    if (req.user) {
      return res.json(supabaseFeed);
    }
    const guestFeed = getAllGuestPosts();
    const seen = new Set(guestFeed.map((post) => post.id));
    return res.json([...guestFeed, ...supabaseFeed.filter((post) => !seen.has(post.id))]);
  } catch (error) {
    if (!req.user) return res.json(getAllGuestPosts());
    return fail(res, error);
  }
}

export async function createPost(req, res) {
  if (hasInvalidToken(req, res)) return;
  const {
    caption,
    image,
    mediaType = '',
    location = '',
    tags = [],
    filter = 'none',
    visibility = 'Public',
  } = req.body;
  if (!caption?.trim() || !image?.trim()) {
    return res.status(400).json({ message: 'Caption and media are required.' });
  }
  if (caption.trim().length > 500) {
    return res.status(400).json({ message: 'Caption must be 500 characters or fewer.' });
  }
  const isDataUpload =
    /^data:(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|ogg|quicktime));base64,/i.test(image);
  if (!isDataUpload && !isSafeHttpsImageUrl(image)) {
    return res
      .status(400)
      .json({ message: 'Only public HTTPS media URLs or supported image/video uploads are allowed.' });
  }
  const normalizedTags = normalizeTags(tags);
  const normalizedFilter = normalizeFilter(filter);
  const normalizedVisibility = normalizeVisibility(visibility);
  const resolvedMediaType = isVideoMedia(image, mediaType) ? 'video' : 'image';

  try {
    if (!req.user) {
      readDataUrl(image);
      const guestProfile = getGuestProfile();
      const guestPost = {
        id: `guest-${crypto.randomUUID()}`,
        slug: `guest-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        author: {
          id: 'akash',
          name: guestProfile.name,
          handle: guestProfile.handle,
          avatar: guestProfile.avatar,
        },
        location: String(location || '').trim().slice(0, 120),
        createdAt: 'Just now',
        caption: caption.trim(),
        image: image.trim(),
        mediaType: resolvedMediaType,
        filter: normalizedFilter,
        visibility: normalizedVisibility,
        tags: normalizedTags,
        likes: 0,
        comments: 0,
        isLiked: false,
        isSaved: false,
        commentList: [],
      };
      return res.status(201).json(addGuestPost(guestPost));
    }
    const db = dbForToken(req.accessToken);
    const profile = await ensureProfile(db, req.user);
    const slug = `${profile.handle}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const imageUrl = await storeUploadedImage(db, req.user.id, image);
    const { data, error } = await db
      .from('posts')
      .insert({
        slug,
        author_id: req.user.id,
        caption: caption.trim(),
        image_url: imageUrl,
        location: location.trim(),
        tags: normalizedTags,
      })
      .select('id')
      .single();
    if (error) return fail(res, error, 400);
    const feed = await buildFeed(db, req.user.id);
    const created = feed.find((post) => post.id === data.id);
    return res.status(201).json({
      ...created,
      mediaType: resolvedMediaType,
      filter: normalizedFilter,
      visibility: normalizedVisibility,
    });
  } catch (error) {
    return fail(res, error, error.status || 500);
  }
}

async function toggleRelation(req, res, table) {
  if (hasInvalidToken(req, res)) return;
  try {
    if (!req.user) {
      const post = findGuestPost(req.params.id);
      if (!post) return res.status(404).json({ message: 'Post not found.' });
      const field = table === 'post_likes' ? 'isLiked' : 'isSaved';
      const active = !post[field];
      const patch = { [field]: active };
      if (table === 'post_likes') {
        patch.likes = Math.max(0, (post.likes || 0) + (active ? 1 : -1));
      }
      updateGuestPost(req.params.id, patch);
      return res.json({ active });
    }
    const db = dbForToken(req.accessToken);
    await ensureProfile(db, req.user);
    const match = { post_id: req.params.id, profile_id: req.user.id };
    const { data, error } = await db.from(table).select('post_id').match(match).maybeSingle();
    if (error) return fail(res, error, 400);
    const result = data
      ? await db.from(table).delete().match(match)
      : await db.from(table).insert(match);
    if (result.error) return fail(res, result.error, 400);
    return res.json({ active: !data });
  } catch (error) {
    return fail(res, error);
  }
}

export const toggleLike = (req, res) => toggleRelation(req, res, 'post_likes');
export const toggleSave = (req, res) => toggleRelation(req, res, 'saved_posts');

export async function updatePost(req, res) {
  if (hasInvalidToken(req, res)) return;
  const { caption, location, tags, filter, visibility } = req.body;
  if (caption !== undefined) {
    if (!caption?.trim()) return res.status(400).json({ message: 'Caption is required.' });
    if (caption.trim().length > 500) {
      return res.status(400).json({ message: 'Caption must be 500 characters or fewer.' });
    }
  }
  try {
    if (!req.user) {
      const post = findGuestPost(req.params.id);
      if (!post) return res.status(404).json({ message: 'Post not found.' });
      if (!isGuestOwnedPost(post)) {
        return res.status(403).json({ message: 'You can only edit your own posts.' });
      }
      const patch = {};
      if (caption !== undefined) patch.caption = caption.trim();
      if (location !== undefined) patch.location = String(location || '').trim().slice(0, 120);
      if (Array.isArray(tags)) patch.tags = normalizeTags(tags);
      if (filter !== undefined) patch.filter = normalizeFilter(filter);
      if (visibility !== undefined) patch.visibility = normalizeVisibility(visibility);
      return res.json(updateGuestPost(req.params.id, patch));
    }
    const db = dbForToken(req.accessToken);
    const patch = {};
    if (caption !== undefined) patch.caption = caption.trim();
    if (location !== undefined) patch.location = String(location || '').trim().slice(0, 120);
    if (Array.isArray(tags)) patch.tags = normalizeTags(tags);
    const { data, error } = await db
      .from('posts')
      .update(patch)
      .eq('id', req.params.id)
      .eq('author_id', req.user.id)
      .select('id')
      .maybeSingle();
    if (error) return fail(res, error, 400);
    if (!data) return res.status(404).json({ message: 'Post not found.' });
    const feed = await buildFeed(db, req.user.id);
    const updated = feed.find((post) => post.id === data.id);
    return res.json({
      ...updated,
      ...(filter !== undefined ? { filter: normalizeFilter(filter) } : {}),
      ...(visibility !== undefined ? { visibility: normalizeVisibility(visibility) } : {}),
    });
  } catch (error) {
    return fail(res, error);
  }
}

export async function deletePost(req, res) {
  if (hasInvalidToken(req, res)) return;
  try {
    if (!req.user) {
      const post = findGuestPost(req.params.id);
      if (!post) return res.status(404).json({ message: 'Post not found.' });
      if (!isGuestOwnedPost(post)) {
        return res.status(403).json({ message: 'You can only delete your own posts.' });
      }
      deleteGuestPost(req.params.id);
      return res.json({ deleted: true, id: req.params.id });
    }
    const db = dbForToken(req.accessToken);
    const { data, error } = await db
      .from('posts')
      .delete()
      .eq('id', req.params.id)
      .eq('author_id', req.user.id)
      .select('id')
      .maybeSingle();
    if (error) return fail(res, error, 400);
    if (!data) return res.status(404).json({ message: 'Post not found.' });
    return res.json({ deleted: true, id: req.params.id });
  } catch (error) {
    return fail(res, error);
  }
}

export async function addComment(req, res) {
  if (hasInvalidToken(req, res)) return;
  const text = req.body.text?.trim();
  const parentId = req.body.parentId ? String(req.body.parentId) : null;
  if (!text) return res.status(400).json({ message: 'Valid comment required.' });
  if (text.length > 500) {
    return res.status(400).json({ message: 'Comment must be 500 characters or fewer.' });
  }
  try {
    if (!req.user) {
      const post = findGuestPost(req.params.id);
      if (!post) return res.status(404).json({ message: 'Post not found.' });
      const guestProfile = getGuestProfile();
      const created = {
        id: `comment-${crypto.randomUUID()}`,
        authorId: 'akash',
        name: guestProfile.name,
        avatar: guestProfile.avatar,
        text,
        time: 'Just now',
        likes: 0,
        isLiked: false,
        replies: [],
      };
      const existingList = post.commentList || [];
      let nextList;
      if (parentId) {
        let matched = false;
        nextList = existingList.map((item) => {
          if (item.id === parentId) {
            matched = true;
            return { ...item, replies: [...(item.replies || []), created] };
          }
          return item;
        });
        if (!matched) nextList = [...existingList, created];
      } else {
        nextList = [...existingList, created];
      }
      updateGuestPost(req.params.id, {
        commentList: nextList,
        comments: (post.comments || 0) + 1,
      });
      return res.status(201).json({ ...created, parentId });
    }
    const db = dbForToken(req.accessToken);
    const profile = await ensureProfile(db, req.user);
    const { data, error } = await db
      .from('comments')
      .insert({
        post_id: req.params.id,
        author_id: req.user.id,
        body: text,
      })
      .select('id,body,created_at')
      .single();
    if (error) return fail(res, error, 400);
    return res.status(201).json({
      id: data.id,
      authorId: req.user.id,
      name: profile.name,
      avatar: profile.avatar_url,
      text: data.body,
      time: 'Just now',
      likes: 0,
      isLiked: false,
      replies: [],
      parentId,
    });
  } catch (error) {
    return fail(res, error);
  }
}

export async function toggleCommentLike(req, res) {
  if (hasInvalidToken(req, res)) return;
  try {
    if (!req.user) {
      const post = findGuestPost(req.params.id);
      if (!post) return res.status(404).json({ message: 'Post not found.' });
      let updatedComment = null;
      const updateList = (items = []) =>
        items.map((item) => {
          if (item.id === req.params.commentId) {
            const active = !item.isLiked;
            updatedComment = {
              ...item,
              isLiked: active,
              likes: Math.max(0, (item.likes || 0) + (active ? 1 : -1)),
            };
            return updatedComment;
          }
          if (item.replies?.length) {
            return { ...item, replies: updateList(item.replies) };
          }
          return item;
        });
      const nextList = updateList(post.commentList || []);
      if (!updatedComment) return res.status(404).json({ message: 'Comment not found.' });
      updateGuestPost(req.params.id, { commentList: nextList });
      return res.json({ active: updatedComment.isLiked, likes: updatedComment.likes });
    }
    return res.json({ active: true });
  } catch (error) {
    return fail(res, error);
  }
}

export async function deleteComment(req, res) {
  if (hasInvalidToken(req, res)) return;
  try {
    if (!req.user) {
      const post = findGuestPost(req.params.id);
      if (!post) return res.status(404).json({ message: 'Post not found.' });
      const guestProfile = getGuestProfile();
      let removedCount = 0;
      const prune = (items = []) =>
        items.reduce((acc, item) => {
          if (item.id === req.params.commentId) {
            const owns =
              item.authorId === 'akash' ||
              item.name === guestProfile.name ||
              item.name === 'Akash Kirar';
            if (!owns) {
              acc.push(item);
              return acc;
            }
            removedCount += 1 + (item.replies?.length || 0);
            return acc;
          }
          const nextReplies = item.replies?.length ? prune(item.replies) : item.replies;
          acc.push(nextReplies !== item.replies ? { ...item, replies: nextReplies } : item);
          return acc;
        }, []);
      const nextList = prune(post.commentList || []);
      if (!removedCount) return res.status(404).json({ message: 'Comment not found or forbidden.' });
      updateGuestPost(req.params.id, {
        commentList: nextList,
        comments: Math.max(0, (post.comments || 0) - removedCount),
      });
      return res.json({ deleted: true, id: req.params.commentId });
    }
    const db = dbForToken(req.accessToken);
    const { data, error } = await db
      .from('comments')
      .delete()
      .eq('id', req.params.commentId)
      .eq('post_id', req.params.id)
      .eq('author_id', req.user.id)
      .select('id')
      .maybeSingle();
    if (error) return fail(res, error, 400);
    if (!data) return res.status(404).json({ message: 'Comment not found.' });
    return res.json({ deleted: true, id: req.params.commentId });
  } catch (error) {
    return fail(res, error);
  }
}

export async function getProfile(req, res) {
  if (hasInvalidToken(req, res)) return;
  try {
    if (!req.user) {
      return res.json(getGuestProfile());
    }
    const db = dbForToken(req.accessToken);
    const profile = await ensureProfile(db, req.user);
    return res.json({
      id: profile.id,
      name: profile.name,
      handle: profile.handle?.startsWith('@') ? profile.handle : `@${profile.handle}`,
      avatar: profile.avatar_url || '',
      cover:
        profile.cover_url ||
        'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=85',
      bio: profile.bio || '',
      location: profile.location || '',
      website: profile.website || '',
      verified: Boolean(profile.verified),
    });
  } catch (error) {
    return fail(res, error);
  }
}

export async function updateProfile(req, res) {
  if (hasInvalidToken(req, res)) return;
  const { name, handle, bio, location, website, avatar, cover } = req.body || {};
  const cleanPatch = {};
  if (name !== undefined) {
    const cleanName = String(name).trim().slice(0, 60);
    if (!cleanName) return res.status(400).json({ message: 'Name cannot be empty.' });
    cleanPatch.name = cleanName;
  }
  if (handle !== undefined) {
    const normalized = String(handle)
      .trim()
      .toLowerCase()
      .replace(/^@+/, '')
      .replace(/[^a-z0-9._]/g, '')
      .slice(0, 30);
    if (!normalized) return res.status(400).json({ message: 'Valid username handle required.' });
    cleanPatch.handle = `@${normalized}`;
  }
  if (bio !== undefined) cleanPatch.bio = String(bio).slice(0, 300);
  if (location !== undefined) cleanPatch.location = String(location).trim().slice(0, 80);
  if (website !== undefined) cleanPatch.website = isSafeWebsiteUrl(website);

  for (const [key, val] of [
    ['avatar', avatar],
    ['cover', cover],
  ]) {
    if (val !== undefined && val !== '') {
      const isData = /^data:image\/(jpeg|png|webp|gif);base64,/i.test(val);
      if (!isData && !isSafeHttpsImageUrl(val)) {
        return res
          .status(400)
          .json({ message: `Invalid ${key} URL. Use an uploaded image or HTTPS URL.` });
      }
      readDataUrl(val);
      cleanPatch[key] = val.trim();
    }
  }

  try {
    if (!req.user) {
      return res.json(updateGuestProfile(cleanPatch));
    }
    const db = dbForToken(req.accessToken);
    const current = await ensureProfile(db, req.user);
    const dbPatch = {};
    if (cleanPatch.name) dbPatch.name = cleanPatch.name;
    if (cleanPatch.handle) dbPatch.handle = cleanPatch.handle.replace(/^@+/, '');
    if (cleanPatch.bio !== undefined) dbPatch.bio = cleanPatch.bio;
    if (cleanPatch.avatar) {
      dbPatch.avatar_url = await storeUploadedImage(db, req.user.id, cleanPatch.avatar);
    }
    const { data, error } = await db
      .from('profiles')
      .update(dbPatch)
      .eq('id', req.user.id)
      .select('*')
      .single();
    if (error) return fail(res, error, 400);
    return res.json({
      id: data.id,
      name: data.name,
      handle: data.handle?.startsWith('@') ? data.handle : `@${data.handle}`,
      avatar: data.avatar_url || current.avatar_url || '',
      cover: cleanPatch.cover || '',
      bio: data.bio || '',
      location: cleanPatch.location ?? '',
      website: cleanPatch.website ?? '',
      verified: Boolean(data.verified),
    });
  } catch (error) {
    return fail(res, error, error.status || 500);
  }
}

export async function getFollowing(req, res) {
  if (hasInvalidToken(req, res)) return;
  return res.json({ following: getGuestFollowing() });
}

export async function toggleFollowCreator(req, res) {
  if (hasInvalidToken(req, res)) return;
  const raw = String(req.body?.handle || '').trim().toLowerCase();
  if (!raw || raw.length > 40) {
    return res.status(400).json({ message: 'Valid creator handle is required.' });
  }
  const handle = raw.startsWith('@') ? raw : `@${raw}`;
  return res.json(toggleGuestFollow(handle));
}

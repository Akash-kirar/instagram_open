import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { posts as defaultPosts, user as defaultUser } from '../data/store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_PATH = path.join(__dirname, 'guest-state.json');

const DEFAULT_PROFILE = {
  ...defaultUser,
  cover: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=85',
  bio: 'B.Tech CSE | Developer | Photographer 📸\nSharing my journey, projects and moments. 💙',
  location: 'Bengaluru, India',
  website: '',
  verified: true,
};

const DEFAULT_CHATS = [
  {
    id: 'priya',
    name: 'Priya Sharma',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80',
    unread: 1,
    messages: [{ id: 'm1', from: 'them', text: 'That looks amazing! 😍', time: '2m' }],
  },
  {
    id: 'rohit',
    name: 'Rohit Verma',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80',
    unread: 1,
    messages: [{ id: 'm2', from: 'them', text: 'Are you visiting the trip?', time: '10m' }],
  },
  {
    id: 'neha',
    name: 'Neha Singh',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=100&q=80',
    unread: 1,
    messages: [{ id: 'm3', from: 'them', text: 'Sure, let’s plan it!', time: '1h' }],
  },
];

const DEFAULT_NOTIFICATIONS = [
  { id: 'n1', type: 'like', text: 'Priya liked your mountain post', time: '2m', unread: true, postId: 'peak-sunset' },
  { id: 'n2', type: 'follow', text: 'Riya Singh started following you', time: '18m', unread: true },
  { id: 'n3', type: 'comment', text: 'Mohan commented on your photo', time: '1h', unread: true, postId: 'peak-sunset' },
];

function createInitialState() {
  return {
    createdPosts: [],
    deletedPostIds: [],
    postOverrides: {},
    profile: { ...DEFAULT_PROFILE },
    following: ['@nishakapoor'],
    blockedHandles: [],
    reportedPostIds: [],
    reports: [],
    interests: [],
    notes: [],
    chats: DEFAULT_CHATS.map((c) => ({ ...c, messages: [...c.messages] })),
    notifications: [...DEFAULT_NOTIFICATIONS],
  };
}

function loadState() {
  if (process.env.NODE_ENV === 'test') {
    return createInitialState();
  }
  try {
    if (!fs.existsSync(STATE_PATH)) return createInitialState();
    const parsed = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
    const initial = createInitialState();
    return {
      createdPosts: Array.isArray(parsed.createdPosts) ? parsed.createdPosts : [],
      deletedPostIds: Array.isArray(parsed.deletedPostIds) ? parsed.deletedPostIds : [],
      postOverrides: parsed.postOverrides && typeof parsed.postOverrides === 'object' ? parsed.postOverrides : {},
      profile: { ...DEFAULT_PROFILE, ...(parsed.profile || {}) },
      following: Array.isArray(parsed.following) ? parsed.following : initial.following,
      blockedHandles: Array.isArray(parsed.blockedHandles) ? parsed.blockedHandles : [],
      reportedPostIds: Array.isArray(parsed.reportedPostIds) ? parsed.reportedPostIds : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      interests: Array.isArray(parsed.interests) ? parsed.interests : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      chats: Array.isArray(parsed.chats) && parsed.chats.length ? parsed.chats : initial.chats,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : initial.notifications,
    };
  } catch {
    return createInitialState();
  }
}

const state = loadState();

export function persistGuestState() {
  if (process.env.NODE_ENV === 'test') return;
  try {
    const tmpPath = `${STATE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpPath, STATE_PATH);
  } catch {
    // Ignore filesystem errors in restricted environments.
  }
}

export function getGuestProfile() {
  return { ...state.profile };
}

export function updateGuestProfile(patch) {
  state.profile = { ...state.profile, ...patch };
  for (const post of state.createdPosts) {
    if (post.author?.id === 'akash') {
      post.author = {
        ...post.author,
        name: state.profile.name,
        handle: state.profile.handle,
        avatar: state.profile.avatar,
      };
    }
  }
  persistGuestState();
  return getGuestProfile();
}

export function getGuestFollowing() {
  return [...state.following];
}

export function toggleGuestFollow(handle) {
  const idx = state.following.indexOf(handle);
  const following = idx === -1;
  if (following) state.following.unshift(handle);
  else state.following.splice(idx, 1);
  persistGuestState();
  return { following, list: [...state.following] };
}

export function getAllGuestPosts() {
  const deleted = new Set(state.deletedPostIds);
  return [...state.createdPosts, ...defaultPosts]
    .filter((post) => !deleted.has(post.id))
    .map((post) => {
      const override = state.postOverrides[post.id];
      const base = override ? { ...post, ...override } : { ...post };
      if (base.author?.id === 'akash') {
        base.author = {
          ...base.author,
          name: state.profile.name,
          handle: state.profile.handle,
          avatar: state.profile.avatar,
        };
      }
      return base;
    });
}

export function addGuestPost(post) {
  state.createdPosts.unshift(post);
  if (state.createdPosts.length > 100) {
    state.createdPosts.length = 100;
  }
  persistGuestState();
  return post;
}

export function findGuestPost(id) {
  return getAllGuestPosts().find((post) => post.id === id) || null;
}

export function isGuestOwnedPost(post) {
  if (!post) return false;
  return (
    post.author?.id === 'akash' ||
    post.author?.handle === state.profile.handle ||
    state.createdPosts.some((item) => item.id === post.id)
  );
}

export function updateGuestPost(id, patch) {
  const createdIdx = state.createdPosts.findIndex((item) => item.id === id);
  if (createdIdx !== -1) {
    state.createdPosts[createdIdx] = { ...state.createdPosts[createdIdx], ...patch };
    persistGuestState();
    return findGuestPost(id);
  }
  const seed = defaultPosts.find((item) => item.id === id);
  if (!seed || state.deletedPostIds.includes(id)) return null;
  state.postOverrides[id] = { ...(state.postOverrides[id] || {}), ...patch };
  persistGuestState();
  return findGuestPost(id);
}

export function deleteGuestPost(id) {
  const createdIdx = state.createdPosts.findIndex((item) => item.id === id);
  if (createdIdx !== -1) {
    state.createdPosts.splice(createdIdx, 1);
    delete state.postOverrides[id];
    persistGuestState();
    return true;
  }
  if (!state.deletedPostIds.includes(id) && defaultPosts.some((item) => item.id === id)) {
    state.deletedPostIds.push(id);
    delete state.postOverrides[id];
    persistGuestState();
    return true;
  }
  return false;
}

export function getChatsState() {
  return state.chats.map((chat) => ({ ...chat, messages: [...(chat.messages || [])] }));
}

export function addChatMessageState({ chatId, name, avatar, text }) {
  const idx = state.chats.findIndex((c) => c.id === chatId || c.name === name);
  const msg = {
    id: `m-${crypto.randomUUID()}`,
    from: 'me',
    text,
    time: 'Just now',
  };
  if (idx !== -1) {
    state.chats[idx] = {
      ...state.chats[idx],
      unread: 0,
      messages: [...(state.chats[idx].messages || []), msg],
    };
    persistGuestState();
    return { chat: state.chats[idx], message: msg };
  }
  const created = {
    id: chatId,
    name: name || chatId,
    avatar: avatar || DEFAULT_PROFILE.avatar,
    unread: 0,
    messages: [msg],
  };
  state.chats.unshift(created);
  persistGuestState();
  return { chat: created, message: msg };
}

export function markChatReadState(chatId) {
  const idx = state.chats.findIndex((c) => c.id === chatId);
  if (idx === -1) return null;
  state.chats[idx] = { ...state.chats[idx], unread: 0 };
  persistGuestState();
  return state.chats[idx];
}

export function getPrivateNotes() {
  return [...state.notes];
}

export function upsertPrivateNote(note) {
  const idx = state.notes.findIndex((n) => n.id === note.id);
  if (idx !== -1) {
    state.notes[idx] = { ...state.notes[idx], ...note };
  } else {
    state.notes.unshift(note);
  }
  persistGuestState();
  return note;
}

export function removePrivateNote(id) {
  const prevLen = state.notes.length;
  state.notes = state.notes.filter((n) => n.id !== id);
  if (state.notes.length !== prevLen) {
    persistGuestState();
    return true;
  }
  return false;
}

export function getSafetyAndPrefs() {
  return {
    blockedHandles: [...state.blockedHandles],
    reportedPostIds: [...state.reportedPostIds],
    interests: [...state.interests],
    reportsCount: state.reports.length,
  };
}

export function addSafetyReport({ postId, reason, details = '' }) {
  const report = {
    id: `rep-${crypto.randomUUID()}`,
    postId,
    reason,
    details,
    createdAt: new Date().toISOString(),
  };
  state.reports.unshift(report);
  if (postId && !state.reportedPostIds.includes(postId)) {
    state.reportedPostIds.push(postId);
  }
  persistGuestState();
  return { report, reportedPostIds: [...state.reportedPostIds] };
}

export function toggleBlockedHandleState(handle) {
  const idx = state.blockedHandles.indexOf(handle);
  const blocked = idx === -1;
  if (blocked) state.blockedHandles.push(handle);
  else state.blockedHandles.splice(idx, 1);
  persistGuestState();
  return { blocked, blockedHandles: [...state.blockedHandles] };
}

export function setInterestsState(interests) {
  state.interests = interests;
  persistGuestState();
  return [...state.interests];
}

export function getNotificationsState() {
  return [...state.notifications];
}

export function markNotificationsReadState(id = null) {
  state.notifications = state.notifications.map((item) =>
    !id || item.id === id ? { ...item, unread: false } : item,
  );
  persistGuestState();
  return [...state.notifications];
}

export function clearNotificationsState() {
  state.notifications = [];
  persistGuestState();
  return [];
}

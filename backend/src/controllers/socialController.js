import {
  addChatMessageState,
  addSafetyReport,
  clearNotificationsState,
  getChatsState,
  getNotificationsState,
  getPrivateNotes,
  getSafetyAndPrefs,
  markChatReadState,
  markNotificationsReadState,
  removePrivateNote,
  setInterestsState,
  toggleBlockedHandleState,
  upsertPrivateNote,
} from '../data/guestStore.js';

const REPORT_REASONS = new Set(['Spam', 'Harassment', 'Misinformation', 'Inappropriate']);
const NOTE_COLORS = new Set(['default', 'purple', 'amber', 'mint', 'sky']);

function checkToken(req, res) {
  if (req.accessToken && !req.user) {
    res.status(401).json({ message: 'Please sign in to continue.' });
    return true;
  }
  return false;
}

function isSafeMedia(value) {
  if (!value) return true;
  const trimmed = String(value).trim();
  if (/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed.length * 0.75 <= 1024 * 1024;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getChats(req, res) {
  if (checkToken(req, res)) return;
  return res.json(getChatsState());
}

export function sendChatMessage(req, res) {
  if (checkToken(req, res)) return;
  const chatId = decodeURIComponent(String(req.params.chatId || '')).trim().slice(0, 60);
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  if (!chatId || !text) {
    return res.status(400).json({ message: 'Chat recipient and message text are required.' });
  }
  const result = addChatMessageState({
    chatId,
    name: String(req.body?.name || '').trim().slice(0, 60),
    avatar: isSafeMedia(req.body?.avatar) ? String(req.body?.avatar || '').trim() : '',
    text,
  });
  return res.status(201).json(result);
}

export function markChatRead(req, res) {
  if (checkToken(req, res)) return;
  const chatId = decodeURIComponent(String(req.params.chatId || '')).trim();
  const chat = markChatReadState(chatId);
  if (!chat) return res.status(404).json({ message: 'Conversation not found.' });
  return res.json(chat);
}

export function listNotes(req, res) {
  if (checkToken(req, res)) return;
  return res.json(getPrivateNotes());
}

export function saveNote(req, res) {
  if (checkToken(req, res)) return;
  const { id, title = '', body = '', image = '', color = 'default', pinned = false } = req.body || {};
  const cleanTitle = String(title).trim().slice(0, 120);
  const cleanBody = String(body).trim().slice(0, 4000);
  const cleanImage = String(image).trim();
  if (!cleanTitle && !cleanBody && !cleanImage) {
    return res.status(400).json({ message: 'Write note text or attach an image.' });
  }
  if (!isSafeMedia(cleanImage)) {
    return res.status(400).json({ message: 'Invalid note image or exceeds 1 MB limit.' });
  }
  const timestamp = new Date().toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const note = {
    id: id ? String(id).slice(0, 64) : `note-${crypto.randomUUID()}`,
    title: cleanTitle,
    body: cleanBody,
    image: cleanImage,
    color: NOTE_COLORS.has(color) ? color : 'default',
    pinned: Boolean(pinned),
    createdAt: req.body?.createdAt || timestamp,
    updatedAt: id ? `Edited ${timestamp}` : undefined,
    createdAtMs: Number(req.body?.createdAtMs) || Date.now(),
  };
  return res.status(id ? 200 : 201).json(upsertPrivateNote(note));
}

export function deleteNoteById(req, res) {
  if (checkToken(req, res)) return;
  const ok = removePrivateNote(req.params.id);
  if (!ok) return res.status(404).json({ message: 'Note not found.' });
  return res.json({ deleted: true, id: req.params.id });
}

export function getSafetyPrefs(req, res) {
  if (checkToken(req, res)) return;
  return res.json(getSafetyAndPrefs());
}

export function submitReport(req, res) {
  if (checkToken(req, res)) return;
  const postId = String(req.body?.postId || '').trim().slice(0, 80);
  const reason = REPORT_REASONS.has(req.body?.reason) ? req.body.reason : 'Spam';
  const details = String(req.body?.details || '').trim().slice(0, 400);
  if (!postId) {
    return res.status(400).json({ message: 'Post ID is required to submit a report.' });
  }
  return res.status(201).json(addSafetyReport({ postId, reason, details }));
}

export function toggleBlockCreator(req, res) {
  if (checkToken(req, res)) return;
  const raw = String(req.body?.handle || '').trim().toLowerCase().slice(0, 40);
  if (!raw) return res.status(400).json({ message: 'Valid handle is required.' });
  const handle = raw.startsWith('@') ? raw : `@${raw}`;
  return res.json(toggleBlockedHandleState(handle));
}

export function saveInterests(req, res) {
  if (checkToken(req, res)) return;
  const raw = Array.isArray(req.body?.interests) ? req.body.interests : [];
  const clean = [...new Set(raw.map((t) => String(t).trim().replace(/^#+/, '').slice(0, 24)).filter(Boolean))].slice(0, 12);
  return res.json({ interests: setInterestsState(clean) });
}

export function listNotifications(req, res) {
  if (checkToken(req, res)) return;
  return res.json(getNotificationsState());
}

export function readNotifications(req, res) {
  if (checkToken(req, res)) return;
  const id = req.body?.id ? String(req.body.id) : null;
  return res.json(markNotificationsReadState(id));
}

export function purgeNotifications(req, res) {
  if (checkToken(req, res)) return;
  return res.json(clearNotificationsState());
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'what', 'which', 'who', 'whom', 'where', 'when', 'why', 'how',
  'do', 'does', 'did', 'can', 'could', 'should', 'would', 'will',
  'i', 'me', 'my', 'mine', 'you', 'your', 'yours', 'we', 'our',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'from', 'by', 'about',
  'and', 'or', 'but', 'if', 'then', 'that', 'this', 'these', 'those',
  'have', 'has', 'had', 'tell', 'show', 'give', 'find', 'answer', 'based',
  'only', 'please', 'any', 'all', 'some', 'there', 'it', 'its',
]);

export function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((word) => word.trim())
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word));
}

function scoreTextMatch(tokens, text, weight = 1) {
  if (!text || !tokens.length) return 0;
  const lower = String(text).toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (lower.includes(token)) {
      score += weight;
      if (new RegExp(`\\b${token}\\b`, 'i').test(lower)) {
        score += weight * 0.5;
      }
    }
  }
  return score;
}

function scoreNote(note, tokens, lowerQ) {
  let score = 0;
  score += scoreTextMatch(tokens, note.title, 3);
  score += scoreTextMatch(tokens, note.body, 2);
  if (lowerQ.includes('pinned') && note.pinned) score += 4;
  if (/\b(image|images|photo|photos|pic|picture|pictures)\b/.test(lowerQ) && note.image) {
    score += 3;
  }
  if (note.pinned && score > 0) score += 0.5;
  return score;
}

function scorePost(post, tokens, lowerQ) {
  let score = 0;
  score += scoreTextMatch(tokens, post.caption, 2.5);
  score += scoreTextMatch(tokens, (post.tags || []).join(' '), 2.5);
  score += scoreTextMatch(tokens, post.location, 2);
  score += scoreTextMatch(tokens, post.author?.name, 2);
  const commentsText = (post.commentList || []).map((c) => `${c.name}: ${c.text}`).join(' ');
  score += scoreTextMatch(tokens, commentsText, 1.5);
  if (/\b(saved|bookmark|bookmarked)\b/.test(lowerQ) && post.isSaved) score += 4;
  if (/\b(liked|like|likes|popular|trending)\b/.test(lowerQ) && (post.isLiked || post.likes > 0)) {
    score += 2;
  }
  return score;
}

function noteToSource(note) {
  return {
    id: note.id,
    kind: 'note',
    title: note.title || 'Untitled Note',
    snippet: note.body || (note.image ? 'Image note attachment' : 'Note'),
    meta: `${note.pinned ? 'Pinned · ' : ''}${note.updatedAt || note.createdAt || 'Note'}`,
    image: note.image || '',
  };
}

function postToSource(post) {
  const authorName = post.author?.name || 'Limit user';
  const tags = post.tags?.length ? ` · ${post.tags.map((t) => `#${t}`).join(' ')}` : '';
  return {
    id: post.id,
    kind: 'post',
    title: `${authorName}${post.location ? ` (${post.location})` : ''}`,
    snippet: post.caption || 'Photo post',
    meta: `${post.createdAt || 'Post'}${tags}`,
    image: post.image || '',
  };
}

function formatNoteLines(matchedNotes) {
  return matchedNotes
    .map((note) => {
      const label = note.title ? `**${note.title}**` : '**Untitled Note**';
      const detail = note.body ? `: ${note.body}` : note.image ? ' (contains an attached image)' : '';
      return `• ${label}${detail}`;
    })
    .join('\n');
}

function formatPostLines(matchedPosts) {
  return matchedPosts
    .map((post) => {
      const author = post.author?.name || 'User';
      const loc = post.location ? ` [${post.location}]` : '';
      return `• **${author}**${loc}: ${post.caption}`;
    })
    .join('\n');
}

export function answerFromKnowledgeBase({
  question,
  scope = 'notes',
  notes = [],
  posts = [],
}) {
  const cleanQ = String(question || '').trim();
  const normalizedScope = ['notes', 'both', 'posts'].includes(scope) ? scope : 'notes';

  if (!cleanQ) {
    return {
      answer: 'Ask a question about your notes or posts to get a grounded answer.',
      sources: [],
      scopeUsed: normalizedScope,
    };
  }

  const lowerQ = cleanQ.toLowerCase();
  const tokens = tokenize(cleanQ);
  const safeNotes = Array.isArray(notes) ? notes : [];
  const safePosts = Array.isArray(posts) ? posts : [];

  const isSummaryQuery =
    /\b(summar|overview|all notes|my notes|what notes|list|how many|count)\b/.test(lowerQ);
  const isPinnedQuery = /\bpinned\b/.test(lowerQ);
  const isImageQuery = /\b(image|images|photo|photos|pic|picture|pictures)\b/.test(lowerQ);
  const isSavedQuery = /\b(saved|bookmark|bookmarked)\b/.test(lowerQ);

  // 1. Always understand Notes first (unless scope is strictly 'posts').
  let matchedNotes = [];
  if (normalizedScope !== 'posts') {
    if (safeNotes.length > 0) {
      if (isPinnedQuery && !tokens.some((t) => t !== 'pinned' && t !== 'notes' && t !== 'note')) {
        matchedNotes = safeNotes.filter((n) => n.pinned);
      } else if (isImageQuery && tokens.every((t) => ['image', 'images', 'photo', 'photos', 'pic', 'picture', 'pictures', 'note', 'notes'].includes(t))) {
        matchedNotes = safeNotes.filter((n) => Boolean(n.image));
      } else if (isSummaryQuery && tokens.every((t) => ['summarize', 'summary', 'overview', 'notes', 'note', 'list', 'many', 'count'].includes(t))) {
        matchedNotes = safeNotes.slice(0, 6);
      } else {
        matchedNotes = safeNotes
          .map((note) => ({ note, score: scoreNote(note, tokens, lowerQ) }))
          .filter((entry) => entry.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 4)
          .map((entry) => entry.note);
      }
    }
  }

  // Strictly Notes Only mode: never read Posts.
  if (normalizedScope === 'notes') {
    if (!safeNotes.length) {
      return {
        answer:
          "You don't have any notes yet. Open the Notes section to add a note, and I will answer strictly from your notes.",
        sources: [],
        scopeUsed: 'notes',
      };
    }
    if (!matchedNotes.length) {
      return {
        answer:
          `I couldn't find anything matching "${cleanQ}" in your notes. In Notes Only mode, I only answer using information saved in your notes.`,
        sources: [],
        scopeUsed: 'notes',
      };
    }
    const header =
      isSummaryQuery && !isPinnedQuery
        ? `You have ${safeNotes.length} ${safeNotes.length === 1 ? 'note' : 'notes'} (${safeNotes.filter((n) => n.pinned).length} pinned). Based on your notes:`
        : `Based on your notes (${matchedNotes.length} ${matchedNotes.length === 1 ? 'match' : 'matches'}):`;
    return {
      answer: `${header}\n${formatNoteLines(matchedNotes)}`,
      sources: matchedNotes.map(noteToSource),
      scopeUsed: 'notes',
    };
  }

  // 2. Search Posts when scope is 'both' or 'posts'.
  let matchedPosts = [];
  if (safePosts.length > 0) {
    if (isSavedQuery && tokens.every((t) => ['saved', 'bookmark', 'bookmarked', 'post', 'posts'].includes(t))) {
      matchedPosts = safePosts.filter((p) => p.isSaved);
    } else if (isSummaryQuery && normalizedScope === 'posts' && tokens.every((t) => ['summarize', 'summary', 'overview', 'post', 'posts', 'list', 'many', 'count'].includes(t))) {
      matchedPosts = safePosts.slice(0, 5);
    } else {
      matchedPosts = safePosts
        .map((post) => ({ post, score: scorePost(post, tokens, lowerQ) }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 4)
        .map((entry) => entry.post);
    }
  }

  if (normalizedScope === 'posts') {
    if (!matchedPosts.length) {
      return {
        answer: `I couldn't find anything matching "${cleanQ}" in the posts feed.`,
        sources: [],
        scopeUsed: 'posts',
      };
    }
    return {
      answer: `Based on posts:\n${formatPostLines(matchedPosts)}`,
      sources: matchedPosts.map(postToSource),
      scopeUsed: 'posts',
    };
  }

  // Scope === 'both': prioritize Notes first, then Posts.
  if (!matchedNotes.length && !matchedPosts.length) {
    return {
      answer: `I couldn't find anything matching "${cleanQ}" in your notes or posts.`,
      sources: [],
      scopeUsed: 'both',
    };
  }

  const parts = [];
  if (matchedNotes.length) {
    parts.push(`From your notes first:\n${formatNoteLines(matchedNotes)}`);
  } else {
    parts.push('No matching notes found; checking posts:');
  }
  if (matchedPosts.length) {
    parts.push(`From posts:\n${formatPostLines(matchedPosts)}`);
  }

  return {
    answer: parts.join('\n\n'),
    sources: [...matchedNotes.map(noteToSource), ...matchedPosts.map(postToSource)],
    scopeUsed: 'both',
  };
}

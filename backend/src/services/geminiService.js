const GEMINI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];

export function getGeminiApiKey() {
  return process.env.GEMINI_API_KEY || process.env.Gemini_API_Key_4 || '';
}

async function callGemini({ parts, systemInstruction, responseMimeType }) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  for (const model of MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const payload = {
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 600,
          ...(responseMimeType ? { responseMimeType } : {}),
        },
        ...(systemInstruction
          ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
          : {}),
      };
      const res = await fetch(`${GEMINI_ENDPOINT}/${model}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim();
      if (text) return { text, model };
    } catch {
      // Try next fallback model.
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

function serializeNotes(notes) {
  if (!notes.length) return 'No notes saved.';
  return notes
    .slice(0, 30)
    .map(
      (n, i) =>
        `[Note ${i + 1}] Title: ${n.title || 'Untitled'} | Pinned: ${Boolean(n.pinned)} | HasImage: ${Boolean(n.image)} | Date: ${n.updatedAt || n.createdAt || 'Unknown'}\nContent: ${n.body || '(image only)'}`,
    )
    .join('\n\n');
}

function serializePosts(posts) {
  if (!posts.length) return 'No posts available.';
  return posts
    .slice(0, 20)
    .map((p, i) => {
      const comments = (p.commentList || [])
        .map((c) => `${c.name}: ${c.text}`)
        .join(' | ');
      return `[Post ${i + 1}] Author: ${p.author?.name || 'User'} | Location: ${p.location || 'Public'} | Tags: ${(p.tags || []).join(', ')} | Saved: ${Boolean(p.isSaved)} | Likes: ${p.likes || 0}\nCaption: ${p.caption || ''}${comments ? `\nComments: ${comments}` : ''}`;
    })
    .join('\n\n');
}

export async function generateGroundedAnswerWithGemini({
  question,
  scope = 'notes',
  notes = [],
  posts = [],
}) {
  if (scope === 'notes' && !notes.length) return null;

  let systemInstruction = '';
  let contextBlock = '';

  if (scope === 'notes') {
    systemInstruction =
      'You are Ask AI inside the Limit app. First read and understand the provided Notes carefully. ' +
      'Answer ONLY based on facts explicitly written in the provided Notes. ' +
      'Do NOT use outside knowledge, do NOT guess, and do NOT mention or use any Posts. ' +
      'If the answer is not in the Notes, clearly say: "I couldn\'t find that in your notes." Keep answers concise and helpful.';
    contextBlock = `USER NOTES:\n${serializeNotes(notes)}`;
  } else if (scope === 'posts') {
    systemInstruction =
      'You are Ask AI inside the Limit app. Answer ONLY using facts explicitly present in the provided Posts. ' +
      'Do NOT invent details outside the provided Posts. If not found, say so clearly.';
    contextBlock = `POSTS FEED:\n${serializePosts(posts)}`;
  } else {
    systemInstruction =
      'You are Ask AI inside the Limit app. First read and understand the User Notes, then check Posts. ' +
      'Prioritize facts from User Notes first, and clearly distinguish what came from Notes vs Posts. ' +
      'Answer ONLY using facts in the provided Notes and Posts—never invent outside information.';
    contextBlock = `USER NOTES (PRIMARY):\n${serializeNotes(notes)}\n\nPOSTS FEED (SECONDARY):\n${serializePosts(posts)}`;
  }

  return callGemini({
    systemInstruction,
    parts: [{ text: `${contextBlock}\n\nUSER QUESTION: ${question}` }],
  });
}

export async function generateCaptionWithGemini({
  topic = '',
  location = '',
  image = '',
}) {
  const parts = [];
  const dataMatch = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    String(image || ''),
  );
  if (dataMatch) {
    parts.push({
      inlineData: {
        mimeType: dataMatch[1].toLowerCase(),
        data: dataMatch[2].replace(/\s/g, ''),
      },
    });
  }

  const promptText =
    'Write a short, engaging social photo caption (1-2 sentences, <= 220 characters, natural tone) and 3-5 relevant topic tags without # symbols. ' +
    `Context: draft/topic="${topic || 'daily moment'}", location="${location || 'anywhere'}". ` +
    'Return valid JSON strictly matching {"caption":"...","tags":["Tag1","Tag2"]}.';
  parts.push({ text: promptText });

  const result = await callGemini({
    parts,
    responseMimeType: 'application/json',
  });
  if (!result) return null;

  try {
    const parsed = JSON.parse(result.text);
    if (!parsed?.caption) return null;
    return {
      caption: String(parsed.caption).trim().slice(0, 500),
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.map((t) => String(t).trim().replace(/^#+/, '')).filter(Boolean).slice(0, 6)
        : ['Moments', 'Limit'],
      model: result.model,
      provider: 'gemini',
    };
  } catch {
    return null;
  }
}

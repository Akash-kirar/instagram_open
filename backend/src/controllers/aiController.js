import { answerFromKnowledgeBase } from '../services/askAiEngine.js';
import {
  generateCaptionWithGemini,
  generateGroundedAnswerWithGemini,
} from '../services/geminiService.js';

export async function askAi(req, res) {
  const { question, scope = 'notes', notes = [], posts = [] } = req.body || {};
  const cleanQuestion = String(question || '').trim();
  if (!cleanQuestion) {
    return res.status(400).json({ message: 'Please enter a question for Ask AI.' });
  }
  if (cleanQuestion.length > 500) {
    return res.status(400).json({ message: 'Question must be 500 characters or fewer.' });
  }

  const normalizedScope = ['notes', 'both', 'posts'].includes(scope) ? scope : 'notes';
  const safeNotes = Array.isArray(notes) ? notes : [];
  const safePosts = Array.isArray(posts) ? posts : [];
  const localResult = answerFromKnowledgeBase({
    question: cleanQuestion,
    scope: normalizedScope,
    notes: safeNotes,
    posts: safePosts,
  });

  if (process.env.NODE_ENV !== 'test') {
    const gemini = await generateGroundedAnswerWithGemini({
      question: cleanQuestion,
      scope: normalizedScope,
      notes: safeNotes,
      posts: safePosts,
    });
    if (gemini?.text) {
      const notFound = /couldn'?t find|not in your notes|no matching/i.test(gemini.text);
      const fallbackSources =
        !notFound && !localResult.sources.length && normalizedScope === 'notes'
          ? safeNotes.slice(0, 3).map((note) => ({
              id: note.id,
              kind: 'note',
              title: note.title || 'Untitled Note',
              snippet: note.body || (note.image ? 'Image note attachment' : 'Note'),
              meta: `${note.pinned ? 'Pinned · ' : ''}${note.updatedAt || note.createdAt || 'Note'}`,
              image: note.image || '',
            }))
          : localResult.sources;

      return res.json({
        answer: gemini.text,
        sources: notFound ? [] : fallbackSources,
        scopeUsed: normalizedScope,
        provider: 'gemini',
        model: gemini.model,
      });
    }
  }

  return res.json({ ...localResult, provider: 'local' });
}

export async function suggestCaption(req, res) {
  const { topic = '', location = '', image = '' } = req.body || {};
  if (process.env.NODE_ENV !== 'test') {
    const gemini = await generateCaptionWithGemini({ topic, location, image });
    if (gemini) return res.json(gemini);
  }

  const place = String(location || '').trim();
  const baseTopic = String(topic || '').trim();
  const caption = baseTopic
    ? `${baseTopic}${place ? ` in ${place}` : ''} ✨`
    : place
      ? `Capturing quiet moments in ${place} 📸✨`
      : 'Sharing a favorite moment today ✨📸';
  return res.json({
    caption,
    tags: ['Moments', 'Photography', ...(place ? [place.split(',')[0].trim()] : ['Life'])],
    provider: 'local',
  });
}

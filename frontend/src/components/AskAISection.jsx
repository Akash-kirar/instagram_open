import { useEffect, useState } from "react";
import {
  FileText,
  Image as ImageIcon,
  Send,
  Sparkles,
  StickyNote,
  Trash2,
} from "lucide-react";
import { answerFromKnowledgeBase } from "../utils/askAiEngine.js";
import {
  API_URL,
  ASK_AI_KEY,
  authHeaders,
  readJsonStorage,
  scopedStorageKey,
  writeJsonStorage,
} from "../data/appData";

const SCOPE_OPTIONS = [
  { id: "notes", label: "Notes Only", hint: "Answers strictly from your Notes only" },
  { id: "both", label: "Notes + Posts", hint: "Checks your Notes first, then Posts" },
  { id: "posts", label: "Posts Only", hint: "Answers strictly from Posts" },
];

const QUICK_PROMPTS = {
  notes: ["Summarize my notes", "Show pinned notes", "Notes with images"],
  both: ["Summarize my notes", "What are my saved posts?", "Where is the mountain photo?"],
  posts: ["What are my saved posts?", "Who commented on my post?", "Summarize posts"],
};

function renderRichLine(line, idx) {
  const parts = String(line).split(/(\*\*[^*]+\*\*)/g);
  return (
    <p key={idx} className="ai-answer-line">
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </p>
  );
}

export default function AskAISection({
  notes,
  posts,
  session,
  onOpenNotes,
  onViewImage,
}) {
  const storageKey = scopedStorageKey(ASK_AI_KEY, session?.user?.id);
  const [scope, setScope] = useState("notes");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(() => readJsonStorage(storageKey, []));

  useEffect(() => {
    setHistory(readJsonStorage(storageKey, []));
  }, [storageKey]);

  useEffect(() => {
    writeJsonStorage(storageKey, history.slice(-20));
  }, [history, storageKey]);

  const activeScopeMeta = SCOPE_OPTIONS.find((item) => item.id === scope) || SCOPE_OPTIONS[0];

  const resolveSourceMedia = (sources = []) =>
    sources.map((src) => {
      if (src.kind === "note") {
        const localNote = notes.find((n) => n.id === src.id);
        return { ...src, image: localNote?.image || "" };
      }
      const localPost = posts.find((p) => p.id === src.id);
      return { ...src, image: localPost?.image || "", filter: localPost?.filter };
    });

  const ask = async (rawQuestion) => {
    const clean = String(rawQuestion ?? question).trim();
    if (!clean || busy) return;
    setQuestion("");
    setBusy(true);

    const compactNotes = notes.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      pinned: n.pinned,
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
      image: n.image ? "attached" : "",
    }));
    const compactPosts = posts.map((p) => ({
      id: p.id,
      caption: p.caption,
      location: p.location,
      tags: p.tags,
      createdAt: p.createdAt,
      likes: p.likes,
      isLiked: p.isLiked,
      isSaved: p.isSaved,
      author: { name: p.author?.name, handle: p.author?.handle },
      commentList: (p.commentList || []).map((c) => ({ name: c.name, text: c.text })),
      image: p.image ? "attached" : "",
    }));

    let result;
    try {
      const response = await fetch(`${API_URL}/api/ask-ai`, {
        method: "POST",
        headers: authHeaders(session, true),
        body: JSON.stringify({
          question: clean,
          scope,
          notes: compactNotes,
          posts: compactPosts,
        }),
      }).catch(() => null);
      if (response?.ok) {
        result = await response.json();
      }
    } catch {
      result = null;
    }

    if (!result) {
      result = answerFromKnowledgeBase({
        question: clean,
        scope,
        notes: compactNotes,
        posts: compactPosts,
      });
    }

    const entry = {
      id: `ai-${Date.now()}`,
      question: clean,
      answer: result.answer,
      scopeUsed: result.scopeUsed || scope,
      provider: result.provider || "local",
      model: result.model || "",
      sources: resolveSourceMedia(result.sources),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setHistory((prev) => [...prev, entry]);
    setBusy(false);
  };

  return (
    <section className="ask-ai-section" aria-label="Ask AI Assistant">
      <div className="notes-header">
        <div>
          <span className="eyebrow">KNOWLEDGE ASSISTANT</span>
          <h2>Ask AI</h2>
          <p>{activeScopeMeta.hint}</p>
        </div>
        <div className="notes-header-actions">
          <span className="notes-total">
            {notes.length} {notes.length === 1 ? "note" : "notes"} · {posts.length} posts
          </span>
          {history.length > 0 && (
            <button
              type="button"
              className="note-export-btn"
              onClick={() => setHistory([])}
              aria-label="Clear AI chat"
            >
              <Trash2 size={14} /> Clear
            </button>
          )}
        </div>
      </div>

      <div className="ai-scope-bar" role="group" aria-label="AI knowledge source">
        {SCOPE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={scope === opt.id ? "selected" : ""}
            onClick={() => setScope(opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {scope !== "posts" && notes.length === 0 && (
        <div className="ai-empty-notes-banner">
          <span>No notes saved yet. Add notes so Ask AI can answer from them.</span>
          <button type="button" className="profile-btn secondary" onClick={onOpenNotes}>
            <StickyNote size={14} /> Open Notes
          </button>
        </div>
      )}

      <div className="ai-prompts-row">
        {(QUICK_PROMPTS[scope] || QUICK_PROMPTS.notes).map((promptText) => (
          <button
            key={promptText}
            type="button"
            className="ai-prompt-chip"
            onClick={() => ask(promptText)}
          >
            <Sparkles size={13} /> {promptText}
          </button>
        ))}
      </div>

      <div className="ai-chat-list">
        {history.length ? (
          history.map((turn) => (
            <div key={turn.id} className="ai-turn">
              <div className="ai-user-bubble">
                <span>{turn.question}</span>
                <small>{turn.time}</small>
              </div>
              <div className="ai-assistant-card">
                <div className="ai-assistant-head">
                  <Sparkles size={15} />
                  <strong>
                    Ask AI (
                    {turn.scopeUsed === "notes"
                      ? "Notes Only"
                      : turn.scopeUsed === "posts"
                        ? "Posts Only"
                        : "Notes + Posts"}
                    )
                  </strong>
                  {turn.provider === "gemini" && (
                    <span className="ai-model-badge">Gemini AI</span>
                  )}
                </div>
                <div className="ai-answer-body">
                  {String(turn.answer || "")
                    .split("\n")
                    .filter((l) => l.length > 0)
                    .map(renderRichLine)}
                </div>
                {turn.sources?.length > 0 && (
                  <div className="ai-sources">
                    <span className="ai-sources-label">Sources used:</span>
                    <div className="ai-sources-grid">
                      {turn.sources.map((src) => (
                        <div key={`${src.kind}-${src.id}`} className="ai-source-card">
                          <div className="ai-source-meta">
                            <span className={`ai-source-badge ${src.kind}`}>
                              {src.kind === "note" ? (
                                <StickyNote size={12} />
                              ) : (
                                <FileText size={12} />
                              )}
                              {src.kind === "note" ? "Note" : "Post"}
                            </span>
                            <small>{src.meta}</small>
                          </div>
                          <b>{src.title}</b>
                          <p>{src.snippet}</p>
                          <div className="ai-source-actions">
                            {src.image && (
                              <button
                                type="button"
                                className="ai-source-btn"
                                onClick={() =>
                                  onViewImage({
                                    image: src.image,
                                    filter: src.filter,
                                    caption: src.snippet,
                                    author: { name: src.title },
                                  })
                                }
                              >
                                <ImageIcon size={13} /> View image
                              </button>
                            )}
                            {src.kind === "note" && (
                              <button
                                type="button"
                                className="ai-source-btn"
                                onClick={onOpenNotes}
                              >
                                Open Notes
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="empty-search notes-empty">
            <Sparkles size={36} />
            <h2>Ask anything from your notes</h2>
            <p>
              By default, Ask AI reads your <strong>Notes</strong> first and answers strictly from what you saved there. Switch to <strong>Notes + Posts</strong> anytime to include feed posts.
            </p>
          </div>
        )}
      </div>

      <form
        className="ai-input-bar"
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            scope === "notes"
              ? "Ask a question based only on your notes..."
              : scope === "posts"
                ? "Ask a question based on posts..."
                : "Ask a question based on your notes and posts..."
          }
          maxLength={500}
        />
        <button type="submit" disabled={busy || !question.trim()} aria-label="Submit question">
          <Send size={17} /> {busy ? "Thinking…" : "Ask"}
        </button>
      </form>
    </section>
  );
}

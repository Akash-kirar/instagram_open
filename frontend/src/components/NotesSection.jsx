import { useMemo, useRef, useState } from "react";
import {
  Camera,
  Copy,
  Download,
  Pencil,
  Pin,
  Plus,
  Send,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import {
  API_URL,
  NOTE_COLORS,
  authHeaders,
  copyTextToClipboard,
  processImageFile,
  safeImageUrl,
} from "../data/appData";

export default function NotesSection({
  notes,
  setNotes,
  query,
  session,
  onViewImage,
  onPromoteToPost,
  setToast,
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [image, setImage] = useState("");
  const [imageName, setImageName] = useState("");
  const [color, setColor] = useState("default");
  const [filter, setFilter] = useState("all");
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const fileInput = useRef(null);

  const resetForm = () => {
    setTitle("");
    setBody("");
    setImage("");
    setImageName("");
    setColor("default");
    setEditingId(null);
    setError("");
    if (fileInput.current) fileInput.current.value = "";
  };

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processImageFile(file);
      setImage(dataUrl);
      setImageName(file.name);
      setError("");
    } catch (uploadError) {
      setError(uploadError.message || "Could not read the selected image.");
      event.target.value = "";
    }
  };

  const saveNote = (event) => {
    event.preventDefault();
    const rawImage = image.trim();
    const cleanedImage = rawImage ? safeImageUrl(rawImage) : "";
    if (rawImage && !cleanedImage) {
      setError("Use an uploaded image or a valid HTTPS image URL.");
      return;
    }
    if (!title.trim() && !body.trim() && !cleanedImage) {
      setError("Write a note or add an image before saving.");
      return;
    }
    const timestamp = new Date().toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    if (editingId) {
      const target = notes.find((n) => n.id === editingId);
      const updatedNote = {
        ...target,
        id: editingId,
        title: title.trim(),
        body: body.trim(),
        image: cleanedImage,
        color,
        updatedAt: `Edited ${timestamp}`,
      };
      setNotes((prev) =>
        prev.map((note) => (note.id === editingId ? updatedNote : note)),
      );
      fetch(`${API_URL}/api/notes/${encodeURIComponent(editingId)}`, {
        method: "PATCH",
        headers: authHeaders(session, true),
        body: JSON.stringify(updatedNote),
      }).catch(() => {});
      setToast("Note updated");
    } else {
      const newNote = {
        id: `note-${Date.now()}`,
        title: title.trim(),
        body: body.trim(),
        image: cleanedImage,
        color,
        pinned: false,
        createdAt: timestamp,
        createdAtMs: Date.now(),
      };
      setNotes((prev) => [newNote, ...prev]);
      fetch(`${API_URL}/api/notes`, {
        method: "POST",
        headers: authHeaders(session, true),
        body: JSON.stringify(newNote),
      }).catch(() => {});
      setToast("Note saved");
    }
    resetForm();
  };

  const startEdit = (note) => {
    setEditingId(note.id);
    setTitle(note.title || "");
    setBody(note.body || "");
    setImage(note.image || "");
    setColor(note.color || "default");
    setImageName("");
    setError("");
  };

  const togglePin = (id) => {
    let nextNote = null;
    setNotes((prev) =>
      prev.map((note) => {
        if (note.id === id) {
          nextNote = { ...note, pinned: !note.pinned };
          return nextNote;
        }
        return note;
      }),
    );
    if (nextNote) {
      fetch(`${API_URL}/api/notes/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: authHeaders(session, true),
        body: JSON.stringify(nextNote),
      }).catch(() => {});
    }
  };

  const deleteNote = (id) => {
    setNotes((prev) => prev.filter((note) => note.id !== id));
    fetch(`${API_URL}/api/notes/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: authHeaders(session),
    }).catch(() => {});
    if (editingId === id) resetForm();
    setToast("Note deleted");
  };

  const exportNotes = () => {
    if (!notes.length) {
      setToast("No notes to export");
      return;
    }
    const content = notes
      .map(
        (n) =>
          `# ${n.title || "Untitled Note"} (${n.updatedAt || n.createdAt})${n.pinned ? " [Pinned]" : ""}\n${n.body || ""}\n`,
      )
      .join("\n---\n\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "limit-notes.txt";
    link.click();
    URL.revokeObjectURL(url);
    setToast("Exported notes");
  };

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...notes]
      .filter((note) => {
        if (filter === "pinned" && !note.pinned) return false;
        if (filter === "images" && !note.image) return false;
        return !q || `${note.title} ${note.body}`.toLowerCase().includes(q);
      })
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [filter, notes, query]);

  return (
    <section className="notes-section" aria-label="Personal Notes">
      <div className="notes-header">
        <div>
          <span className="eyebrow">PRIVATE WORKSPACE</span>
          <h2>Your Notes</h2>
          <p>Keep personal notes and images here — separate from your public posts feed.</p>
        </div>
        <div className="notes-header-actions">
          <span className="notes-total">
            {notes.length} {notes.length === 1 ? "note" : "notes"}
          </span>
          {notes.length > 0 && (
            <button
              type="button"
              className="note-export-btn"
              onClick={exportNotes}
              title="Export notes as text"
            >
              <Download size={14} /> Export
            </button>
          )}
        </div>
      </div>

      <form className="note-composer" onSubmit={saveNote}>
        <input
          className="note-title-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Note title (optional)"
          maxLength={120}
        />
        <textarea
          className="note-body-input"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write your note..."
          rows={3}
          maxLength={2000}
        />

        {image && (
          <div className="note-image-preview">
            <img src={image} alt="Note attachment preview" />
            <button
              type="button"
              className="note-remove-image"
              onClick={() => {
                setImage("");
                setImageName("");
                if (fileInput.current) fileInput.current.value = "";
              }}
              aria-label="Remove note image"
            >
              <X size={16} /> Remove image
            </button>
          </div>
        )}

        <div className="note-colors" role="group" aria-label="Note color">
          {NOTE_COLORS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={color === item.id ? `note-color-dot ${item.id} selected` : `note-color-dot ${item.id}`}
              onClick={() => setColor(item.id)}
              title={item.label}
              aria-label={`${item.label} color`}
            />
          ))}
        </div>

        <div className="note-toolbar">
          <label className="note-upload-btn">
            <Camera size={17} /> Upload image
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleImageUpload}
            />
          </label>
          <input
            className="note-url-input"
            value={imageName ? "" : image}
            onChange={(e) => {
              setImageName("");
              setImage(e.target.value);
            }}
            placeholder={
              imageName
                ? `Selected file: ${imageName}`
                : "Or paste an image URL..."
            }
          />
          {editingId && (
            <button type="button" className="note-cancel-btn" onClick={resetForm}>
              Cancel
            </button>
          )}
          <button type="submit" className="note-save-btn">
            <Plus size={17} /> {editingId ? "Update Note" : "Add Note"}
          </button>
        </div>
        {error && <p className="form-error">{error}</p>}
      </form>

      {notes.length > 0 && (
        <div className="explore-tags">
          {[
            ["all", "All"],
            ["pinned", "Pinned"],
            ["images", "With images"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={filter === key ? "selected" : ""}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {filteredNotes.length ? (
        <div className="notes-grid">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              className={`note-card color-${note.color || "default"}${note.pinned ? " pinned" : ""}`}
            >
              <div className="note-card-head">
                <div>
                  {note.title && <h3>{note.title}</h3>}
                  <small>{note.updatedAt || note.createdAt}</small>
                </div>
                <div className="note-card-actions">
                  {onPromoteToPost && (
                    <button
                      type="button"
                      onClick={() => onPromoteToPost(note)}
                      aria-label="Turn note into post"
                      title="Turn into a Post draft"
                    >
                      <Send size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    className={note.pinned ? "active" : ""}
                    onClick={() => togglePin(note.id)}
                    aria-label={note.pinned ? "Unpin note" : "Pin note"}
                    title={note.pinned ? "Unpin note" : "Pin note"}
                  >
                    <Pin size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const copied = await copyTextToClipboard(
                        [note.title, note.body].filter(Boolean).join("\n"),
                      );
                      setToast(copied ? "Note copied" : "Clipboard permission unavailable");
                    }}
                    aria-label="Copy note"
                    title="Copy note"
                  >
                    <Copy size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(note)}
                    aria-label="Edit note"
                    title="Edit note"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNote(note.id)}
                    aria-label="Delete note"
                    title="Delete note"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              {note.body && <p className="note-card-body">{note.body}</p>}
              {note.image && (
                <button
                  type="button"
                  className="note-image-trigger"
                  onClick={() =>
                    onViewImage({
                      image: note.image,
                      caption: note.title || note.body,
                      author: { name: "Personal Note" },
                    })
                  }
                  aria-label="View full note image"
                >
                  <img
                    src={note.image}
                    alt={note.title || "Note attachment"}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-search notes-empty">
          <StickyNote size={36} />
          <h2>{query || filter !== "all" ? "No matching notes" : "No notes yet"}</h2>
          <p>
            {query
              ? `No personal notes match “${query}”.`
              : filter !== "all"
                ? "Try switching back to All notes above."
                : "Add your first note above — with text, an uploaded image, or an image URL."}
          </p>
        </div>
      )}
    </section>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Image,
  Infinity as InfinityIcon,
  MapPin,
  MessageCircle,
  Moon,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import {
  API_URL,
  CHATS_KEY,
  DRAFTS_KEY,
  PHOTO_FILTERS,
  authHeaders,
  collectCreators,
  copyTextToClipboard,
  currentUser,
  defaultChats,
  defaultProfile,
  fmt,
  getFilterCss,
  isVideoMedia,
  parseTags,
  processImageFile,
  processMediaFile,
  readJsonStorage,
  safeImageUrl,
  safeMediaUrl,
  scopedStorageKey,
  stories,
  storyPhotos,
  writeJsonStorage,
} from "../data/appData";

const escapeListeners = [];

function useEscapeKey(onClose) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const entry = () => closeRef.current?.();
    escapeListeners.push(entry);
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (escapeListeners[escapeListeners.length - 1] === entry) {
        event.stopPropagation();
        entry();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      const idx = escapeListeners.indexOf(entry);
      if (idx !== -1) escapeListeners.splice(idx, 1);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);
}

const QUICK_EMOJIS = ["📸", "✨", "🏔️", "❤️", "🔥", "💻"];

export function Logo() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <InfinityIcon size={25} strokeWidth={2.8} aria-hidden="true" />
      </span>
      <span>Limit</span>
    </div>
  );
}

export function CreatePost({
  onClose,
  onPublish,
  onSaveEdit,
  editingPost = null,
  initialDraft = null,
  initialFocus = "caption",
  profile,
  defaultVisibility = "Public",
  session,
  canInteract,
  onRequireAuth,
  setToast,
}) {
  const draftsKey = scopedStorageKey(DRAFTS_KEY, session?.user?.id);
  const seed = editingPost || initialDraft;
  const [caption, setCaption] = useState(seed?.caption || "");
  const [image, setImage] = useState(
    seed?.image ||
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=90",
  );
  const [location, setLocation] = useState(
    seed?.location ?? "Bengaluru, India",
  );
  const [visibility, setVisibility] = useState(
    seed?.visibility || defaultVisibility,
  );
  const [tags, setTags] = useState(
    seed?.tags ? (Array.isArray(seed.tags) ? seed.tags.join(", ") : seed.tags) : "Travel, Nature",
  );
  const [filter, setFilter] = useState(seed?.filter || "none");
  const [mediaType, setMediaType] = useState(
    seed?.mediaType || (isVideoMedia(seed?.image) ? "video" : "image"),
  );
  const [drafts, setDrafts] = useState(() => readJsonStorage(draftsKey, []));
  const [activeDraftId, setActiveDraftId] = useState(null);
  const [error, setError] = useState("");
  const [selectedFileName, setSelectedFileName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [aiSuggesting, setAiSuggesting] = useState(false);
  const [previewBroken, setPreviewBroken] = useState(false);
  const fileInput = useRef(null);
  const captionInputRef = useRef(null);
  const locationInputRef = useRef(null);

  useEscapeKey(onClose);

  useEffect(() => {
    setPreviewBroken(false);
  }, [image]);

  useEffect(() => {
    if (initialFocus === "location") {
      locationInputRef.current?.focus();
    } else if (initialFocus === "file" || initialFocus === "video") {
      fileInput.current?.click();
    } else {
      captionInputRef.current?.focus();
    }
  }, [initialFocus]);

  const isVideo = isVideoMedia(image, mediaType);

  const suggestAiCaption = async () => {
    setAiSuggesting(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/ai-caption`, {
        method: "POST",
        headers: authHeaders(session, true),
        body: JSON.stringify({
          topic: caption,
          location,
          image: image.startsWith("data:image/") ? image : "",
        }),
      });
      if (!response.ok) throw new Error("Could not suggest caption");
      const data = await response.json();
      if (data.caption) setCaption(data.caption);
      if (Array.isArray(data.tags) && data.tags.length) {
        setTags(data.tags.join(", "));
      }
      setToast?.(
        data.provider === "gemini"
          ? "Caption & tags generated with Gemini ✨"
          : "Suggested caption & tags ✨",
      );
    } catch {
      setError("AI caption suggestion failed. Please try again.");
    } finally {
      setAiSuggesting(false);
    }
  };

  const previewFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const result = await processMediaFile(file);
      setError("");
      setSelectedFileName(file.name);
      setImage(result.url);
      setMediaType(result.mediaType);
    } catch (uploadError) {
      setError(uploadError.message || "Could not read selected file.");
      event.target.value = "";
    }
  };

  const saveDraft = () => {
    if (!caption.trim() && !image.trim()) {
      setError("Write a caption or choose a photo/video before saving a draft.");
      return;
    }
    const nextDraft = {
      id: activeDraftId || `draft-${Date.now()}`,
      caption,
      image: image.trim(),
      mediaType: isVideo ? "video" : "image",
      location,
      visibility,
      tags,
      filter,
    };
    const next = [nextDraft, ...drafts.filter((d) => d.id !== nextDraft.id)].slice(0, 6);
    setDrafts(next);
    writeJsonStorage(draftsKey, next);
    setToast("Saved to drafts");
    onClose();
  };

  const loadDraft = (draft) => {
    setSelectedFileName("");
    setActiveDraftId(draft.id);
    setCaption(draft.caption || "");
    setImage(draft.image || "");
    setMediaType(draft.mediaType || (isVideoMedia(draft.image) ? "video" : "image"));
    setLocation(draft.location || "");
    setVisibility(draft.visibility || defaultVisibility);
    setTags(draft.tags || "");
    setFilter(draft.filter || "none");
  };

  const removeDraft = (draftId) => {
    const remaining = drafts.filter((d) => d.id !== draftId);
    setDrafts(remaining);
    writeJsonStorage(draftsKey, remaining);
    if (activeDraftId === draftId) setActiveDraftId(null);
  };

  const clearPublishedDraft = () => {
    if (!activeDraftId) return;
    removeDraft(activeDraftId);
  };

  const publish = async (e) => {
    e.preventDefault();
    if (!canInteract) {
      onRequireAuth();
      return setError("Sign in or skip before sharing a post.");
    }
    const mediaValue = safeMediaUrl(image);
    if (!caption.trim() || !image.trim()) {
      return setError("Add a caption and a photo or video to share your moment.");
    }
    if (!mediaValue) {
      return setError("Use an uploaded photo/video or a valid HTTPS URL.");
    }
    const resolvedMediaType = isVideoMedia(mediaValue, mediaType) ? "video" : "image";
    setUploading(true);
    try {
      if (editingPost) {
        const patch = {
          caption: caption.trim(),
          location: location.trim(),
          visibility,
          tags: parseTags(tags),
          filter,
          image: mediaValue,
          mediaType: resolvedMediaType,
        };
        const res = await fetch(`${API_URL}/api/posts/${editingPost.id}`, {
          method: "PATCH",
          headers: authHeaders(session, true),
          body: JSON.stringify(patch),
        }).catch(() => null);
        if (res && !res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(errData?.message || "Could not save changes to server.");
        }
        onSaveEdit(editingPost.id, patch);
        return;
      }

      const result = await fetch(`${API_URL}/api/posts`, {
        method: "POST",
        headers: authHeaders(session, true),
        body: JSON.stringify({
          caption,
          image: mediaValue,
          mediaType: resolvedMediaType,
          location,
          visibility,
          tags: parseTags(tags),
          filter,
        }),
      }).catch(() => null);
      if (result?.ok) {
        clearPublishedDraft();
        onPublish(await result.json());
        return;
      }
      if (!session && !result) {
        clearPublishedDraft();
        onPublish({
          id: `guest-${Date.now()}`,
          author: {
            id: "akash",
            name: profile?.name || currentUser.name,
            handle: profile?.handle || currentUser.handle,
            avatar: profile?.avatar || currentUser.avatar,
          },
          location: location.trim(),
          createdAt: "Just now",
          caption: caption.trim(),
          image: mediaValue,
          mediaType: resolvedMediaType,
          filter,
          visibility,
          tags: parseTags(tags),
          likes: 0,
          comments: 0,
          isLiked: false,
          isSaved: false,
          commentList: [],
        });
        return;
      }
      const errData = await result?.json().catch(() => null);
      throw new Error(errData?.message || "Post could not be saved");
    } catch (publishError) {
      setError(
        publishError.message ||
          "We could not publish this post. Check your connection and try again.",
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="create-modal"
        onSubmit={publish}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={editingPost ? "Edit post" : "Create post"}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">
              {editingPost ? "EDIT MOMENT" : "CREATE A MOMENT"}
            </span>
            <h2>{editingPost ? "Update your post" : "Share with your world"}</h2>
          </div>
          <button type="button" className="close" onClick={onClose} aria-label="Close composer">
            <X />
          </button>
        </div>

        {!editingPost && drafts.length > 0 && (
          <div className="drafts-bar">
            <span>Drafts ({drafts.length}):</span>
            {drafts.map((draft, i) => (
              <span key={draft.id} className="draft-chip-wrap">
                <button
                  type="button"
                  className={activeDraftId === draft.id ? "draft-chip active" : "draft-chip"}
                  onClick={() => loadDraft(draft)}
                >
                  {draft.caption?.slice(0, 18) || `Draft ${i + 1}`}
                </button>
                <button
                  type="button"
                  className="draft-remove"
                  onClick={() => removeDraft(draft.id)}
                  aria-label="Delete draft"
                  title="Delete draft"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="upload-area">
          {image && !previewBroken ? (
            isVideo ? (
              <video
                src={image}
                controls
                playsInline
                muted
                onError={() => setPreviewBroken(true)}
              />
            ) : (
              <img
                src={image}
                alt="Post preview"
                style={{ filter: getFilterCss(filter) }}
                onError={() => setPreviewBroken(true)}
              />
            )
          ) : (
            <button
              type="button"
              className="upload-empty"
              onClick={() => fileInput.current?.click()}
            >
              <Image size={28} />
              <span>
                {previewBroken
                  ? "Media failed to load — choose a file or valid HTTPS URL"
                  : "Add a photo/video or paste a URL below"}
              </span>
            </button>
          )}
          <label>
            <Camera size={19} /> Add photo / video
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,video/ogg"
              onChange={previewFile}
            />
          </label>
        </div>
        <p className="upload-hint">
          Images auto-optimized under <b>1 MB</b> · Videos (MP4, WEBM, MOV, OGG) max <b>2 MB</b>.
        </p>

        {image && !isVideo && (
          <div className="filter-strip" role="group" aria-label="Photo filters">
            {PHOTO_FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={filter === item.id ? "filter-chip active" : "filter-chip"}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        <label className="field">
          <span>Photo or Video URL</span>
          <input
            value={selectedFileName ? "" : image.startsWith("data:") ? "" : image}
            onChange={(e) => {
              setSelectedFileName("");
              setMediaType(isVideoMedia(e.target.value) ? "video" : "image");
              setImage(e.target.value);
            }}
            placeholder={
              selectedFileName
                ? `Selected file: ${selectedFileName}`
                : image.startsWith("data:")
                  ? isVideo
                    ? "Using uploaded video"
                    : "Using uploaded image"
                  : "Paste an image or video URL"
            }
          />
        </label>
        <label className="field">
          <span>Caption</span>
          <textarea
            ref={captionInputRef}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Tell your story..."
            maxLength="500"
          />
          <em>{caption.length}/500</em>
        </label>
        <div className="emoji-row" aria-label="Quick emoji">
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setCaption((prev) => `${prev}${emoji}`.slice(0, 500))}
            >
              {emoji}
            </button>
          ))}
          <button
            type="button"
            className="ai-caption-btn"
            onClick={suggestAiCaption}
            disabled={aiSuggesting}
          >
            <Sparkles size={13} /> {aiSuggesting ? "Writing…" : "AI Write Caption"}
          </button>
        </div>
        <div className="two-fields">
          <label className="field">
            <span>
              <MapPin size={15} /> Location
            </span>
            <input
              ref={locationInputRef}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Visibility</span>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
            >
              <option>Public</option>
              <option>Followers only</option>
              <option>Only me</option>
            </select>
          </label>
        </div>
        <label className="field">
          <span># Tags</span>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Travel, Nature"
          />
        </label>
        {error && <p className="form-error">{error}</p>}
        <div className="composer-submit-row">
          {!editingPost && (
            <button
              type="button"
              className="profile-btn secondary"
              onClick={saveDraft}
            >
              Save draft
            </button>
          )}
          <button className="share-button" disabled={uploading}>
            <Send size={18} />{" "}
            {uploading
              ? "Saving…"
              : editingPost
                ? "Save Changes"
                : "Share Post"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function EditProfileModal({ profile, onClose, onSave }) {
  const [name, setName] = useState(profile.name);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio);
  const [location, setLocation] = useState(profile.location || "");
  const [website, setWebsite] = useState(profile.website || "");
  const [avatar, setAvatar] = useState(profile.avatar);
  const [cover, setCover] = useState(profile.cover);
  const [error, setError] = useState("");
  const avatarInput = useRef(null);
  const coverInput = useRef(null);

  useEscapeKey(onClose);

  const pickImage = async (event, setter) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setter(await processImageFile(file));
      setError("");
    } catch (uploadError) {
      setError(uploadError.message || "Could not read selected image.");
      event.target.value = "";
    }
  };

  const submit = (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setError("Display name is required.");
      return;
    }
    const cleanHandle = handle.trim().replace(/^@+/, "");
    if (!cleanHandle) {
      setError("Username handle is required.");
      return;
    }
    const cleanAvatar = avatar.trim() ? safeImageUrl(avatar) : defaultProfile.avatar;
    const cleanCover = cover.trim() ? safeImageUrl(cover) : defaultProfile.cover;
    if (!cleanAvatar) {
      setError("Use an uploaded photo or valid HTTPS URL for your profile picture.");
      return;
    }
    if (!cleanCover) {
      setError("Use an uploaded photo or valid HTTPS URL for your cover image.");
      return;
    }
    onSave({
      name: name.trim(),
      handle: `@${cleanHandle}`,
      bio: bio.trim(),
      location: location.trim(),
      website: website.trim(),
      avatar: cleanAvatar,
      cover: cleanCover,
    });
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="create-modal edit-profile-modal"
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Edit profile"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">PERSONALIZE</span>
            <h2>Edit Profile</h2>
          </div>
          <button type="button" className="close" onClick={onClose} aria-label="Close edit profile">
            <X />
          </button>
        </div>

        <div className="edit-cover-preview">
          <img src={cover || defaultProfile.cover} alt="Cover preview" />
          <button
            type="button"
            className="edit-media-btn"
            onClick={() => coverInput.current?.click()}
          >
            <Camera size={15} /> Change cover
          </button>
          <input
            ref={coverInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={(e) => pickImage(e, setCover)}
          />
        </div>

        <div className="edit-avatar-row">
          <img src={avatar || defaultProfile.avatar} alt="Avatar preview" />
          <div className="edit-avatar-actions">
            <button
              type="button"
              className="profile-btn secondary"
              onClick={() => avatarInput.current?.click()}
            >
              <Camera size={15} /> Upload new photo
            </button>
            <button
              type="button"
              className="profile-btn secondary"
              onClick={() => setAvatar(defaultProfile.avatar)}
            >
              Reset photo
            </button>
            <input
              ref={avatarInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              hidden
              onChange={(e) => pickImage(e, setAvatar)}
            />
          </div>
        </div>

        <label className="field">
          <span>Profile Photo URL</span>
          <input
            value={avatar.startsWith("data:") ? "" : avatar}
            onChange={(e) => setAvatar(e.target.value)}
            placeholder={
              avatar.startsWith("data:")
                ? "Using uploaded photo"
                : "Paste avatar image URL"
            }
          />
        </label>

        <label className="field">
          <span>Cover Photo URL</span>
          <input
            value={cover.startsWith("data:") ? "" : cover}
            onChange={(e) => setCover(e.target.value)}
            placeholder={
              cover.startsWith("data:")
                ? "Using uploaded cover"
                : "Paste cover image URL"
            }
          />
        </label>

        <div className="two-fields">
          <label className="field">
            <span>Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              required
            />
          </label>
          <label className="field">
            <span>Handle</span>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              maxLength={32}
              required
            />
          </label>
        </div>

        <label className="field">
          <span>Bio</span>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={240}
          />
        </label>

        <div className="two-fields">
          <label className="field">
            <span>Location</span>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              maxLength={80}
            />
          </label>
          <label className="field">
            <span>Website</span>
            <input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="your-site.com"
              maxLength={120}
            />
          </label>
        </div>

        {error && <p className="form-error">{error}</p>}
        <button type="submit" className="share-button">
          <Check size={18} /> Save Profile
        </button>
      </form>
    </div>
  );
}

export function StoryModal({
  story,
  customStory,
  onClose,
  onSelectStory,
  onDeleteStory,
}) {
  const allStories = useMemo(
    () =>
      stories
        .filter(([, url]) => Boolean(url) || Boolean(customStory?.url))
        .map(([name, url]) => ({
          name,
          avatar: url || customStory?.url,
          url: url ? storyPhotos[name] || url : customStory?.url,
          caption: url ? `${name}'s daily moment ✨` : customStory?.caption || "My story",
        })),
    [customStory],
  );

  const idx = allStories.findIndex((item) => item.name === story.name);

  useEscapeKey(onClose);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "ArrowLeft" && idx > 0) onSelectStory(allStories[idx - 1]);
      if (event.key === "ArrowRight" && idx >= 0 && idx < allStories.length - 1) {
        onSelectStory(allStories[idx + 1]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [allStories, idx, onSelectStory]);

  return (
    <div
      className="lightbox-backdrop"
      onMouseDown={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${story.name} story`}
    >
      <div className="story-viewer" onMouseDown={(e) => e.stopPropagation()}>
        {allStories.length > 0 && (
          <div className="story-progress-row">
            {allStories.map((item, i) => (
              <span
                key={item.name}
                className={i <= idx ? "story-progress-seg active" : "story-progress-seg"}
              />
            ))}
          </div>
        )}
        <div className="story-viewer-head">
          <div className="story-viewer-user">
            <img src={story.avatar || story.url} alt={story.name} />
            <strong>{story.name}</strong>
          </div>
          <div className="story-viewer-actions">
            {story.name === "Your story" && onDeleteStory && (
              <button
                type="button"
                className="lightbox-close static"
                onClick={() => {
                  onDeleteStory();
                  onClose();
                }}
                aria-label="Delete your story"
                title="Delete story"
              >
                <Trash2 size={16} />
              </button>
            )}
            <button
              type="button"
              className="lightbox-close static"
              onClick={onClose}
              aria-label="Close story"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <img className="story-viewer-img" src={story.url} alt={`${story.name}'s story`} />
        {allStories.length > 1 && (
          <div className="story-viewer-nav">
            <button
              type="button"
              disabled={idx <= 0}
              onClick={() => idx > 0 && onSelectStory(allStories[idx - 1])}
              aria-label="Previous story"
            >
              <ChevronLeft size={18} /> Prev
            </button>
            <button
              type="button"
              disabled={idx < 0 || idx >= allStories.length - 1}
              onClick={() => idx < allStories.length - 1 && onSelectStory(allStories[idx + 1])}
              aria-label="Next story"
            >
              Next <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ImageModal({
  post,
  posts = [],
  onSelectPost,
  onLike,
  onSave,
  onComment,
  allowComments = true,
  setToast,
  onClose,
}) {
  const [commentText, setCommentText] = useState("");
  const currentPost = posts.find((item) => item.id === post.id) || post;
  const idx = currentPost.id ? posts.findIndex((item) => item.id === currentPost.id) : -1;
  const isFeedPost = Boolean(currentPost.id && onLike && onSave);
  const comments = currentPost.commentList || [];

  useEscapeKey(onClose);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "ArrowLeft" && idx > 0) onSelectPost?.(posts[idx - 1]);
      if (event.key === "ArrowRight" && idx >= 0 && idx < posts.length - 1) {
        onSelectPost?.(posts[idx + 1]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [idx, onSelectPost, posts]);

  const submitComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !onComment) return;
    const ok = await onComment(currentPost, commentText.trim());
    if (ok) setCommentText("");
  };

  const sharePost = async () => {
    const url = currentPost.id
      ? `${location.origin}${location.pathname}?post=${encodeURIComponent(currentPost.id)}`
      : location.href;
    const copied = await copyTextToClipboard(url);
    setToast?.(copied ? "Post link copied to clipboard" : "Clipboard permission unavailable");
  };

  return (
    <div
      className="lightbox-backdrop"
      onMouseDown={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Full image preview"
    >
      <div
        className={isFeedPost ? "lightbox-content with-details" : "lightbox-content"}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="lightbox-close"
          onClick={onClose}
          aria-label="Close full image"
        >
          <X size={20} />
        </button>

        {idx > 0 && (
          <button
            type="button"
            className="lightbox-nav prev"
            onClick={() => onSelectPost(posts[idx - 1])}
            aria-label="Previous image"
          >
            <ChevronLeft size={22} />
          </button>
        )}
        {idx >= 0 && idx < posts.length - 1 && (
          <button
            type="button"
            className="lightbox-nav next"
            onClick={() => onSelectPost(posts[idx + 1])}
            aria-label="Next image"
          >
            <ChevronRight size={22} />
          </button>
        )}

        {isVideoMedia(currentPost.image, currentPost.mediaType) ? (
          <video
            className="lightbox-image lightbox-video"
            src={currentPost.image}
            controls
            autoPlay
            playsInline
          />
        ) : (
          <img
            className="lightbox-image"
            src={currentPost.image}
            alt={currentPost.caption || "Full post visual"}
            style={{ filter: getFilterCss(currentPost.filter) }}
          />
        )}

        {isFeedPost ? (
          <div className="lightbox-bar">
            <div className="lightbox-meta">
              {currentPost.author?.name && <strong>{currentPost.author.name}</strong>}
              {currentPost.caption && <span>{currentPost.caption}</span>}
            </div>
            <div className="lightbox-actions">
              <button
                type="button"
                className={currentPost.isLiked ? "liked" : ""}
                onClick={() => onLike(currentPost)}
              >
                <Heart size={18} fill={currentPost.isLiked ? "currentColor" : "none"} />
                <b>{fmt(currentPost.likes || 0)}</b>
              </button>
              <button
                type="button"
                className={currentPost.isSaved ? "saved" : ""}
                onClick={() => onSave(currentPost)}
              >
                <Bookmark size={18} fill={currentPost.isSaved ? "currentColor" : "none"} />
                <span>{currentPost.isSaved ? "Saved" : "Save"}</span>
              </button>
              <button type="button" onClick={sharePost} aria-label="Copy post link">
                <Share2 size={18} />
              </button>
            </div>
            {comments.length > 0 && (
              <div className="lightbox-comments">
                {comments.map((item) => (
                  <div key={item.id} className="lightbox-comment-item">
                    <strong>{item.name}</strong>
                    <span>{item.text}</span>
                    <small>{item.time}</small>
                  </div>
                ))}
              </div>
            )}
            {allowComments && onComment && (
              <form className="comment-input lightbox-comment-form" onSubmit={submitComment}>
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                />
                <button type="submit" disabled={!commentText.trim()} aria-label="Send comment">
                  <Send size={16} />
                </button>
              </form>
            )}
          </div>
        ) : (
          (currentPost.author?.name || currentPost.caption) && (
            <div className="lightbox-caption">
              {currentPost.author?.name && <strong>{currentPost.author.name}</strong>}
              {currentPost.caption && <span>{currentPost.caption}</span>}
            </div>
          )
        )}
      </div>
    </div>
  );
}

export function CreatorModal({
  creator,
  posts,
  following,
  onToggleFollow,
  onMessage,
  onViewImage,
  onClose,
}) {
  const creatorPosts = posts.filter(
    (post) =>
      post.author?.handle === creator.handle ||
      post.author?.name === creator.name,
  );
  const isFollowing = following.includes(creator.handle);

  useEscapeKey(onClose);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="create-modal creator-modal"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`${creator.name} profile`}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">CREATOR</span>
            <h2>{creator.name}</h2>
          </div>
          <button type="button" className="close" onClick={onClose} aria-label="Close creator profile">
            <X />
          </button>
        </div>

        <div className="creator-head-card">
          <img src={creator.avatar} alt={creator.name} />
          <div>
            <strong>{creator.name}</strong>
            <p className="handle">{creator.handle}</p>
            {creator.bio && <span className="creator-bio">{creator.bio}</span>}
          </div>
        </div>

        <div className="creator-actions-row">
          <button
            type="button"
            className={isFollowing ? "profile-btn secondary" : "profile-btn primary"}
            onClick={() => onToggleFollow(creator.handle, creator.name)}
          >
            {isFollowing ? "Following" : "Follow"}
          </button>
          <button
            type="button"
            className="profile-btn secondary"
            onClick={() => {
              onClose();
              onMessage(creator);
            }}
          >
            <MessageCircle size={15} /> Message
          </button>
        </div>

        <div className="creator-posts-section">
          <h3>Moments ({creatorPosts.length})</h3>
          {creatorPosts.length ? (
            <div className="profile-photos-grid">
              {creatorPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  className="profile-photo-tile"
                  onClick={() => {
                    onClose();
                    onViewImage(post);
                  }}
                >
                  {isVideoMedia(post.image, post.mediaType) ? (
                    <video
                      src={post.image}
                      muted
                      playsInline
                      preload="metadata"
                    />
                  ) : (
                    <img
                      src={post.image}
                      alt={post.caption || "Creator post"}
                      style={{ filter: getFilterCss(post.filter) }}
                    />
                  )}
                </button>
              ))}
            </div>
          ) : (
            <p className="upload-hint">No public moments shared yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function MessageDrawer({
  onClose,
  initialRecipient = null,
  posts = [],
  profile,
  session,
  onChatsChange,
}) {
  const storageKey = scopedStorageKey(CHATS_KEY, session?.user?.id);
  const [chats, setChats] = useState(() => readJsonStorage(storageKey, defaultChats));
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState(null);
  const [draft, setDraft] = useState("");
  const [pickingNew, setPickingNew] = useState(false);

  const contacts = useMemo(
    () => collectCreators(posts, profile?.handle),
    [posts, profile?.handle],
  );

  useEscapeKey(onClose);

  useEffect(() => {
    setChats(readJsonStorage(storageKey, defaultChats));
    setActiveId(null);
    fetch(`${API_URL}/api/chats`, { headers: authHeaders(session) })
      .then((r) => (r.ok ? r.json() : null))
      .then((remote) => {
        if (Array.isArray(remote) && remote.length) {
          setChats(remote);
        }
      })
      .catch(() => {});
  }, [session, storageKey]);

  useEffect(() => {
    if (!initialRecipient) return;
    setChats((all) => {
      const existing = all.find(
        (c) => c.name === initialRecipient.name || c.id === initialRecipient.handle,
      );
      if (existing) {
        setActiveId(existing.id);
        return all.map((c) => (c.id === existing.id ? { ...c, unread: 0 } : c));
      }
      const created = {
        id: initialRecipient.handle || initialRecipient.name,
        name: initialRecipient.name,
        avatar: initialRecipient.avatar || currentUser.avatar,
        unread: 0,
        messages: [],
      };
      setActiveId(created.id);
      return [created, ...all];
    });
  }, [initialRecipient]);

  useEffect(() => {
    writeJsonStorage(storageKey, chats);
    onChatsChange?.(chats);
  }, [chats, onChatsChange, storageKey]);

  const activeChat = chats.find((chat) => chat.id === activeId) || null;
  const visibleChats = chats.filter((chat) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const allText = chat.messages.map((m) => m.text).join(" ");
    return `${chat.name} ${allText}`.toLowerCase().includes(q);
  });

  const openChat = (chatId) => {
    setActiveId(chatId);
    setChats((all) =>
      all.map((chat) => (chat.id === chatId ? { ...chat, unread: 0 } : chat)),
    );
    fetch(`${API_URL}/api/chats/${encodeURIComponent(chatId)}/read`, {
      method: "PATCH",
      headers: authHeaders(session),
    }).catch(() => {});
  };

  const sendMessage = (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !activeChat) return;
    const targetChat = activeChat;
    const msg = {
      id: `m-${Date.now()}`,
      from: "me",
      text,
      time: "Just now",
    };
    setChats((all) =>
      all.map((chat) =>
        chat.id === targetChat.id
          ? { ...chat, unread: 0, messages: [...chat.messages, msg] }
          : chat,
      ),
    );
    setDraft("");
    fetch(`${API_URL}/api/chats/${encodeURIComponent(targetChat.id)}/messages`, {
      method: "POST",
      headers: authHeaders(session, true),
      body: JSON.stringify({
        name: targetChat.name,
        avatar: targetChat.avatar,
        text,
      }),
    }).catch(() => {});
  };

  const startChatWith = (person) => {
    const existing = chats.find((c) => c.name === person.name || c.id === person.handle);
    if (existing) {
      openChat(existing.id);
      setPickingNew(false);
      return;
    }
    const created = {
      id: person.handle || person.name,
      name: person.name,
      avatar: person.avatar || currentUser.avatar,
      unread: 0,
      messages: [],
    };
    setChats((all) => [created, ...all]);
    setActiveId(created.id);
    setPickingNew(false);
  };

  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside
        className="message-drawer"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Messages"
      >
        <div className="drawer-head">
          <div className="drawer-title-group">
            {activeChat && (
              <button
                type="button"
                className="close"
                onClick={() => setActiveId(null)}
                aria-label="Back to chats"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <div>
              <span className="eyebrow">INBOX</span>
              <h2>{activeChat ? activeChat.name : "Messages"}</h2>
            </div>
          </div>
          <button type="button" className="close" onClick={onClose} aria-label="Close messages">
            <X />
          </button>
        </div>

        {activeChat ? (
          <div className="chat-thread">
            <div className="chat-messages">
              {activeChat.messages.length ? (
                activeChat.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={msg.from === "me" ? "chat-bubble mine" : "chat-bubble"}
                  >
                    <p>{msg.text}</p>
                    <small>{msg.time}</small>
                  </div>
                ))
              ) : (
                <p className="chat-empty">Say hello to {activeChat.name} 👋</p>
              )}
            </div>
            <form className="comment-input chat-reply-form" onSubmit={sendMessage}>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Message ${activeChat.name}...`}
                autoFocus
              />
              <button type="submit" aria-label="Send message" disabled={!draft.trim()}>
                <Send size={17} />
              </button>
            </form>
          </div>
        ) : (
          <>
            <label className="drawer-search">
              <Search size={18} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search messages..."
              />
            </label>
            {visibleChats.map((chat) => {
              const last = chat.messages[chat.messages.length - 1];
              const unread = typeof chat.unread === "number" ? chat.unread : chat.messages.some((m) => m.from !== "me") ? 1 : 0;
              return (
                <button
                  type="button"
                  className={unread > 0 ? "chat unread" : "chat"}
                  key={chat.id}
                  onClick={() => openChat(chat.id)}
                >
                  <img src={chat.avatar} alt={chat.name} />
                  <span>
                    <b>{chat.name}</b>
                    <small>{last ? last.text : "Start a conversation"}</small>
                  </span>
                  <time>{last?.time || "New"}</time>
                </button>
              );
            })}
            <button
              type="button"
              className="new-message"
              onClick={() => setPickingNew((v) => !v)}
            >
              <Plus /> {pickingNew ? "Close contacts" : "New message"}
            </button>
            {pickingNew && (
              <div className="new-chat-contacts">
                {contacts.map((person) => (
                  <button
                    type="button"
                    key={person.handle}
                    className="chat"
                    onClick={() => startChatWith(person)}
                  >
                    <img src={person.avatar} alt={person.name} />
                    <span>
                      <b>{person.name}</b>
                      <small>{person.handle}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

export function AuthModal({ onClose, onSkip, setToast }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState("");

  useEscapeKey(onClose);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const action =
      mode === "signin"
        ? supabase.auth.signInWithPassword({ email, password })
        : supabase.auth.signUp({ email, password, options: { data: { name } } });
    const { data, error: authError } = await action;
    setBusy(false);
    if (authError) return setError(authError.message);
    if (mode === "signup" && !data.session) {
      setToast("Account created. Check your email to confirm it, then sign in.");
      return onClose();
    }
    setToast(mode === "signin" ? "Welcome back to Limit" : "Your Limit account is ready");
    onClose();
  };

  const resetPassword = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Enter your email address above first to reset your password.");
      return;
    }
    setResetting(true);
    setError("");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail);
    setResetting(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setToast("Password reset link sent to your email.");
  };

  const resendConfirmation = async () => {
    const confirmationEmail = email.trim();
    if (!confirmationEmail) {
      setError("Enter the email address for your account first.");
      return;
    }

    setResending(true);
    setError("");
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: confirmationEmail,
    });
    setResending(false);

    if (resendError) {
      setError(resendError.message);
      return;
    }

    setToast("Confirmation email sent. Check your inbox and spam folder, then open the link.");
  };

  const needsEmailConfirmation = mode === "signin" && /email not confirmed/i.test(error);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="auth-modal"
        onSubmit={submit}
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={mode === "signin" ? "Sign in" : "Create account"}
      >
        <button type="button" className="auth-skip" onClick={onSkip}>
          Skip for now <X size={17} />
        </button>
        <Logo />
        <h2>{mode === "signin" ? "Welcome back" : "Create your account"}</h2>
        <p>
          {mode === "signin"
            ? "Sign in to post, comment, like and save moments."
            : "Join Limit and start sharing your moments."}
        </p>
        {mode === "signup" && (
          <label className="field">
            <span>Name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              maxLength="60"
            />
          </label>
        )}
        <label className="field">
          <span>Email</span>
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            required
            type="password"
            minLength="6"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
          />
        </label>
        {error && <p className="form-error">{error}</p>}
        {needsEmailConfirmation && (
          <button
            type="button"
            className="auth-switch resend-confirmation"
            onClick={resendConfirmation}
            disabled={resending}
          >
            {resending ? "Sending confirmation…" : "Resend confirmation email"}
          </button>
        )}
        {mode === "signin" && (
          <button
            type="button"
            className="auth-switch"
            onClick={resetPassword}
            disabled={resetting}
          >
            {resetting ? "Sending reset email…" : "Forgot password?"}
          </button>
        )}
        <button className="share-button" disabled={busy}>
          {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
        <button
          type="button"
          className="auth-switch"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError("");
          }}
        >
          {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
      </form>
    </div>
  );
}

export function FollowingModal({
  following = [],
  creators = [],
  onToggleFollow,
  onOpenCreator,
  onClose,
}) {
  useEscapeKey(onClose);

  const list = following.map((handle) => {
    const match = creators.find((c) => c.handle === handle);
    return (
      match || {
        name: handle.replace(/^@/, ""),
        handle,
        bio: "Followed creator",
        avatar: currentUser.avatar,
      }
    );
  });

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="create-modal creator-modal"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Following creators"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">CONNECTIONS</span>
            <h2>Following ({list.length})</h2>
          </div>
          <button type="button" className="close" onClick={onClose} aria-label="Close following list">
            <X />
          </button>
        </div>

        {list.length ? (
          <div className="following-modal-list">
            {list.map((person) => (
              <div className="suggestion" key={person.handle}>
                <button
                  type="button"
                  className="suggestion-person-btn"
                  onClick={() => {
                    onClose();
                    onOpenCreator(person);
                  }}
                >
                  <img src={person.avatar} alt={person.name} />
                  <span>
                    <b>{person.name}</b>
                    <span>{person.handle}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFollow(person.handle, person.name)}
                >
                  Following
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="upload-hint">You aren’t following anyone yet.</p>
        )}
      </div>
    </div>
  );
}

export function SettingsModal({
  settings,
  onUpdate,
  theme,
  onSetTheme,
  profile,
  session,
  guestMode,
  notesCount,
  guestPostsCount,
  blockedCount = 0,
  onOpenEditProfile,
  onOpenAuth,
  onSignOut,
  onClearGuestPosts,
  onClearNotes,
  onClearBlocked,
  onReset,
  setToast,
  onClose,
}) {
  const [newPassword, setNewPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  useEscapeKey(onClose);

  const changePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setToast?.("Password must be at least 6 characters");
      return;
    }
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPw(false);
    if (error) {
      setToast?.(error.message);
      return;
    }
    setNewPassword("");
    setToast?.("Password updated ✨");
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="create-modal settings-modal"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">PREFERENCES</span>
            <h2>Settings</h2>
          </div>
          <button type="button" className="close" onClick={onClose} aria-label="Close settings">
            <X />
          </button>
        </div>

        <div className="settings-section">
          <h3>Appearance & Display</h3>
          <div className="settings-row">
            <div>
              <strong>Theme mode</strong>
              <span>Switch between Light and Dark appearance</span>
            </div>
            <div className="settings-segmented">
              <button
                type="button"
                className={theme === "light" ? "selected" : ""}
                onClick={() => onSetTheme("light")}
              >
                <Sun size={14} /> Light
              </button>
              <button
                type="button"
                className={theme === "dark" ? "selected" : ""}
                onClick={() => onSetTheme("dark")}
              >
                <Moon size={14} /> Dark
              </button>
            </div>
          </div>

          <label className="settings-row toggle">
            <div>
              <strong>Compact feed layout</strong>
              <span>Tighter post spacing and image height</span>
            </div>
            <input
              type="checkbox"
              checked={settings.compactFeed}
              onChange={(e) => onUpdate("compactFeed", e.target.checked)}
            />
            <span className={settings.compactFeed ? "theme-pill on" : "theme-pill"} aria-hidden="true">
              <i />
            </span>
          </label>

          <label className="settings-row toggle">
            <div>
              <strong>Hide “People You May Know”</strong>
              <span>Remove follow suggestions from the right sidebar</span>
            </div>
            <input
              type="checkbox"
              checked={settings.hideSuggestions}
              onChange={(e) => onUpdate("hideSuggestions", e.target.checked)}
            />
            <span className={settings.hideSuggestions ? "theme-pill on" : "theme-pill"} aria-hidden="true">
              <i />
            </span>
          </label>

          <label className="settings-row toggle">
            <div>
              <strong>Hide “Trending Tags”</strong>
              <span>Remove trending hashtag chips from the right sidebar</span>
            </div>
            <input
              type="checkbox"
              checked={settings.hideTrending}
              onChange={(e) => onUpdate("hideTrending", e.target.checked)}
            />
            <span className={settings.hideTrending ? "theme-pill on" : "theme-pill"} aria-hidden="true">
              <i />
            </span>
          </label>
        </div>

        <div className="settings-section">
          <h3>Privacy & Posting</h3>
          <label className="settings-row">
            <div>
              <strong>Default post visibility</strong>
              <span>Pre-selected audience when creating a new post</span>
            </div>
            <select
              className="settings-select"
              value={settings.defaultVisibility}
              onChange={(e) => onUpdate("defaultVisibility", e.target.value)}
            >
              <option value="Public">Public</option>
              <option value="Followers only">Followers only</option>
              <option value="Only me">Only me</option>
            </select>
          </label>

          <label className="settings-row toggle">
            <div>
              <strong>Private account badge</strong>
              <span>Display a Private status indicator on your profile</span>
            </div>
            <input
              type="checkbox"
              checked={settings.privateAccount}
              onChange={(e) => onUpdate("privateAccount", e.target.checked)}
            />
            <span className={settings.privateAccount ? "theme-pill on" : "theme-pill"} aria-hidden="true">
              <i />
            </span>
          </label>

          <label className="settings-row toggle">
            <div>
              <strong>Allow comments on posts</strong>
              <span>Show the comment composer under feed posts</span>
            </div>
            <input
              type="checkbox"
              checked={settings.allowComments}
              onChange={(e) => onUpdate("allowComments", e.target.checked)}
            />
            <span className={settings.allowComments ? "theme-pill on" : "theme-pill"} aria-hidden="true">
              <i />
            </span>
          </label>

          <label className="settings-row toggle">
            <div>
              <strong>Notification badge dot</strong>
              <span>Show unread activity indicator on the bell icon</span>
            </div>
            <input
              type="checkbox"
              checked={settings.pushNotifications}
              onChange={(e) => onUpdate("pushNotifications", e.target.checked)}
            />
            <span className={settings.pushNotifications ? "theme-pill on" : "theme-pill"} aria-hidden="true">
              <i />
            </span>
          </label>
        </div>

        <div className="settings-section">
          <h3>Account & Storage</h3>
          <div className="settings-account-card">
            <img src={profile.avatar} alt={profile.name} />
            <div>
              <strong>{profile.name}</strong>
              <span>
                {session
                  ? `Signed in (${session.user?.email || "account"})`
                  : guestMode
                    ? "Guest mode active (skipped sign-in)"
                    : "Not signed in"}
              </span>
            </div>
            <div className="settings-account-actions">
              <button type="button" className="profile-btn secondary" onClick={onOpenEditProfile}>
                Edit profile
              </button>
              {session ? (
                <button type="button" className="profile-btn secondary" onClick={onSignOut}>
                  Sign out
                </button>
              ) : (
                <button type="button" className="profile-btn primary" onClick={onOpenAuth}>
                  Sign in
                </button>
              )}
            </div>
          </div>

          {session && (
            <form className="settings-password-form" onSubmit={changePassword}>
              <input
                type="password"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 6 chars)"
                aria-label="New password"
              />
              <button type="submit" className="profile-btn secondary" disabled={savingPw}>
                {savingPw ? "Updating…" : "Update password"}
              </button>
            </form>
          )}

          <div className="settings-storage-actions">
            <button type="button" className="profile-btn secondary" onClick={onClearGuestPosts}>
              Clear guest posts ({guestPostsCount})
            </button>
            <button type="button" className="profile-btn secondary" onClick={onClearNotes}>
              Clear notes ({notesCount})
            </button>
            {blockedCount > 0 && onClearBlocked && (
              <button type="button" className="profile-btn secondary" onClick={onClearBlocked}>
                Unblock users ({blockedCount})
              </button>
            )}
            <button type="button" className="profile-btn danger" onClick={onReset}>
              Reset all settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const REPORT_REASONS = ["Spam", "Harassment", "Misinformation", "Inappropriate"];

export function ReportModal({ post, onSubmit, onClose }) {
  const [reason, setReason] = useState("Spam");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  useEscapeKey(onClose);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    await onSubmit(post.id, reason, details.trim());
    setBusy(false);
    onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <form
        className="create-modal report-modal"
        onSubmit={handleSubmit}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Report post"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">SAFETY & MODERATION</span>
            <h2>Report moment</h2>
          </div>
          <button type="button" className="close" onClick={onClose} aria-label="Close report dialog">
            <X />
          </button>
        </div>
        <p className="report-subtitle">
          Help keep Limit respectful. Why are you reporting {post.author?.name || "this post"}?
        </p>
        <div className="report-reasons" role="radiogroup" aria-label="Report reason">
          {REPORT_REASONS.map((item) => (
            <button
              key={item}
              type="button"
              className={reason === item ? "report-reason-btn selected" : "report-reason-btn"}
              onClick={() => setReason(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <label className="field">
          <span>Additional context (optional)</span>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Describe what happened..."
            maxLength={350}
          />
        </label>
        <button type="submit" className="share-button" disabled={busy}>
          {busy ? "Submitting…" : "Submit report & hide post"}
        </button>
      </form>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Bookmark,
  Camera,
  ChevronDown,
  ChevronRight,
  Compass,
  Heart,
  Home,
  Image,
  Infinity,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Paperclip,
  Plus,
  Search,
  Send,
  Settings,
  Share2,
  Sparkles,
  User,
  Users,
  Video,
  X,
  CheckCircle2,
  LogIn,
  LogOut,
  Moon,
  Pencil,
  Pin,
  StickyNote,
  Sun,
  Trash2,
} from "lucide-react";
import { supabase } from "./lib/supabase";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const MAX_IMAGE_BYTES = 1024 * 1024;
const GUEST_POSTS_KEY = "pixora_guest_posts";
const NOTES_KEY = "pixora_notes";
const THEME_KEY = "pixora_theme";
const getInitialTheme = () => {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};
const authHeaders = (session, json = false) => ({
  ...(json ? { "Content-Type": "application/json" } : {}),
  ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
});
const readGuestPosts = () => {
  try {
    const raw = localStorage.getItem(GUEST_POSTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const saveGuestPost = (post) => {
  try {
    const existing = readGuestPosts().filter((item) => item.id !== post.id);
    localStorage.setItem(GUEST_POSTS_KEY, JSON.stringify([post, ...existing].slice(0, 15)));
  } catch {
    // Ignore storage quota errors for large base64 images.
  }
};
const mergePosts = (primary, secondary) => {
  const seen = new Set(primary.map((post) => post.id));
  return [...primary, ...secondary.filter((post) => !seen.has(post.id))];
};
const readNotes = () => {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const currentUser = {
  name: "Akash Kirar",
  handle: "@akashkirar",
  avatar:
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=85",
};
const fallbackPosts = [
  {
    id: "peak-sunset",
    author: currentUser,
    location: "Bengaluru, India",
    createdAt: "2 hours ago",
    caption:
      "A peaceful evening in the mountains 🏔️ Nature always gives the best reset. 💙",
    image:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=90",
    tags: ["Travel", "Mountains", "Sunset", "Nature"],
    likes: 1842,
    comments: 243,
    isLiked: false,
    isSaved: false,
    commentList: [
      {
        id: "c1",
        name: "Priya Sharma",
        text: "Absolutely stunning! 😍",
        time: "1h ago",
        avatar:
          "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80",
      },
      {
        id: "c2",
        name: "Rohit Verma",
        text: "The colors are just magical. Which place is this?",
        time: "55m ago",
        avatar:
          "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80",
      },
    ],
  },
  {
    id: "lake",
    author: {
      name: "Nisha Kapoor",
      handle: "@nishakapoor",
      avatar:
        "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&q=80",
    },
    location: "Lake Louise, Canada",
    createdAt: "5 hours ago",
    caption: "Found a little corner of calm today. ✨",
    image:
      "https://images.unsplash.com/photo-1439853949127-fa647821eba0?auto=format&fit=crop&w=1400&q=90",
    tags: ["Travel", "Lake"],
    likes: 768,
    comments: 51,
    isLiked: false,
    isSaved: false,
    commentList: [],
  },
];
const stories = [
  ["Your story", null],
  [
    "Emma",
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=140&q=85",
  ],
  [
    "Daniel",
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=140&q=85",
  ],
  [
    "Sofia",
    "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=140&q=85",
  ],
  [
    "Liam",
    "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=140&q=85",
  ],
];
const suggestions = [
  [
    "Riya Singh",
    "@riyasingh",
    "2 mutual connections",
    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=100&q=80",
  ],
  [
    "Mohan Patil",
    "@mohanpatil",
    "3 mutual connections",
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80",
  ],
  [
    "Neha Verma",
    "@nehaverma",
    "1 mutual connection",
    "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=100&q=80",
  ],
];
const galleries = [
  "photo-1464822759023-fed622ff2c3b",
  "photo-1439853949127-fa647821eba0",
  "photo-1441974231531-c6227db76b6e",
  "photo-1470770841072-f978cf4d019e",
  "photo-1500534623283-312aade485b7",
  "photo-1472396961693-142e6e269027",
];

const navItems = [
  [Home, "Home"],
  [Compass, "Explore"],
  [MessageCircle, "Messages"],
  [Bell, "Notifications"],
  [Bookmark, "Saved"],
  [StickyNote, "Notes"],
  [User, "Profile"],
];
const fmt = (number) =>
  number >= 1000
    ? `${(number / 1000).toFixed(number >= 10000 ? 0 : 1)}K`
    : number;

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });

const parseTags = (value) =>
  value
    .split(",")
    .map((tag) => tag.trim().replace(/^#/, ""))
    .filter(Boolean)
    .slice(0, 12);

function Logo() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <Infinity size={25} strokeWidth={2.8} aria-hidden="true" />
      </span>
      <span>Limit</span>
    </div>
  );
}

function App() {
  const [posts, setPosts] = useState(() => mergePosts(readGuestPosts(), fallbackPosts));
  const [active, setActive] = useState("Home");
  const [query, setQuery] = useState("");
  const [composer, setComposer] = useState(false);
  const [messages, setMessages] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [toast, setToast] = useState("");
  const [session, setSession] = useState(null);
  const [guestMode, setGuestMode] = useState(false);
  const [pendingComposer, setPendingComposer] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [lightboxPost, setLightboxPost] = useState(null);
  const [theme, setTheme] = useState(getInitialTheme);
  const [notes, setNotes] = useState(readNotes);

  const canInteract = Boolean(session || guestMode);
  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    } catch {
      // Ignore storage quota errors.
    }
  }, [notes]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors.
    }
  }, [theme]);

  const openComposer = () => {
    if (!canInteract) {
      setPendingComposer(true);
      setAuthOpen(true);
      setToast("Sign in or skip to share a post");
      return;
    }
    setComposer(true);
  };

  const skipAuth = () => {
    setGuestMode(true);
    setAuthOpen(false);
    if (pendingComposer) {
      setPendingComposer(false);
      setComposer(true);
    } else {
      setToast("Continuing as guest — you can now share moments");
    }
  };

  const closeAuth = () => {
    setPendingComposer(false);
    setAuthOpen(false);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) =>
      setSession(next),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    fetch(`${API_URL}/api/feed`, { headers: authHeaders(session) })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        if (data.length) {
          setPosts(session ? data : mergePosts(data, readGuestPosts()));
        }
      })
      .catch(() => {});
  }, [session]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);
  const visiblePosts = useMemo(
    () =>
      posts.filter((post) =>
        `${post.author.name} ${post.caption} ${post.tags.join(" ")}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [posts, query],
  );
  const updatePost = (id, patch) =>
    setPosts((all) =>
      all.map((post) => (post.id === id ? { ...post, ...patch } : post)),
    );
  const requireSession = () => {
    if (canInteract) return true;
    setPendingComposer(false);
    setAuthOpen(true);
    setToast("Sign in or skip to use this feature");
    return false;
  };
  const toggleLike = async (post) => {
    if (!requireSession()) return;
    const liked = !post.isLiked;
    updatePost(post.id, {
      isLiked: liked,
      likes: post.likes + (liked ? 1 : -1),
    });
    const response = await fetch(`${API_URL}/api/posts/${post.id}/like`, {
      method: "PATCH",
      headers: authHeaders(session),
    }).catch(() => null);
    if (session && !response?.ok)
      updatePost(post.id, { isLiked: post.isLiked, likes: post.likes });
  };
  const toggleSave = async (post) => {
    if (!requireSession()) return;
    updatePost(post.id, { isSaved: !post.isSaved });
    setToast(
      post.isSaved ? "Removed from saved posts" : "Saved to your collection",
    );
    const response = await fetch(`${API_URL}/api/posts/${post.id}/save`, {
      method: "PATCH",
      headers: authHeaders(session),
    }).catch(() => null);
    if (session && !response?.ok) updatePost(post.id, { isSaved: post.isSaved });
  };
  const addPost = (post) => {
    if (!session) saveGuestPost(post);
    setPosts((items) => [post, ...items]);
    setComposer(false);
    setToast("Your moment has been shared ✨");
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <Logo />
        <label className="search">
          <Search size={19} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, photos, or tags..."
          />
          <kbd>Ctrl K</kbd>
        </label>
        <div className="header-actions">
          <button
            type="button"
            className="icon-button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button
            className="icon-button desktop-only"
            onClick={openComposer}
            aria-label="Create post"
          >
            <Plus />
          </button>
          <button
            className="icon-button notification-button"
            onClick={() => setNotifications(!notifications)}
            aria-label="Notifications"
          >
            <Bell />
            <i />
          </button>
          <button
            className="icon-button"
            onClick={() => setMessages(true)}
            aria-label="Messages"
          >
            <MessageCircle />
          </button>
          {session ? (
            <>
              <img
                src={
                  session.user.user_metadata?.avatar_url || currentUser.avatar
                }
                className="header-avatar"
                alt="Profile"
              />
              <button
                className="auth-link"
                onClick={() => supabase.auth.signOut()}
              >
                <LogOut size={16} /> Sign out
              </button>
            </>
          ) : (
            <button
              className="auth-link primary"
              onClick={() => setAuthOpen(true)}
            >
              <LogIn size={16} /> Sign in
            </button>
          )}
        </div>
        {notifications && (
          <NotificationPanel onClose={() => setNotifications(false)} />
        )}
      </header>
      <div className="page-layout">
        <aside className="sidebar">
          <nav>
            {navItems.map(([Icon, name]) => (
              <button
                key={name}
                onClick={() => {
                  setActive(name);
                  if (name === "Messages") setMessages(true);
                }}
                className={active === name ? "nav-item active" : "nav-item"}
              >
                <Icon size={21} />
                <span>{name}</span>
                {name === "Messages" && <b>3</b>}
                {name === "Notes" && notes.length > 0 && (
                  <b className="notes-badge">{notes.length}</b>
                )}
              </button>
            ))}
          </nav>
          <button className="create-button" onClick={openComposer}>
            <Plus size={21} /> Create Post
          </button>
          <div className="sidebar-promo">
            <Image size={42} />
            <strong>Share your moments with the world</strong>
            <span>Beautiful stories start here.</span>
          </div>
          <div className="sidebar-footer">
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
              <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
              <span className={theme === "dark" ? "theme-pill on" : "theme-pill"} aria-hidden="true">
                <i />
              </span>
            </button>
            <button className="settings-button">
              <Settings size={18} /> Settings
            </button>
          </div>
        </aside>
        <main className="feed">
          {active === "Notes" ? (
            <NotesSection
              notes={notes}
              setNotes={setNotes}
              query={query}
              onViewImage={setLightboxPost}
              setToast={setToast}
            />
          ) : (
            <>
              <div className="mobile-stories">
                <Stories />
              </div>
              <QuickComposer onOpen={openComposer} />
              <div className="feed-tabs">
                <button className="selected">For You</button>
                <button>Following</button>
                <button>Trending</button>
                <button className="grid-button">
                  <span>▦</span>
                </button>
              </div>
              {visiblePosts.length ? (
                visiblePosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onLike={() => toggleLike(post)}
                    onSave={() => toggleSave(post)}
                    onUpdate={updatePost}
                    onViewImage={setLightboxPost}
                    setToast={setToast}
                    session={session}
                    canInteract={canInteract}
                    onRequireAuth={() => setAuthOpen(true)}
                  />
                ))
              ) : (
                <EmptySearch query={query} />
              )}
            </>
          )}
        </main>
        <aside className="rightbar">
          <ProfileCard />
          <SuggestionList setToast={setToast} />
          <Trending setQuery={setQuery} />
        </aside>
      </div>
      <MobileNav
        active={active}
        setActive={setActive}
        onCreate={openComposer}
        onMessages={() => setMessages(true)}
      />
      {composer && (
        <CreatePost
          onClose={() => setComposer(false)}
          onPublish={addPost}
          session={session}
          canInteract={canInteract}
          onRequireAuth={() => setAuthOpen(true)}
          setToast={setToast}
        />
      )}{" "}
      {messages && <MessageDrawer onClose={() => setMessages(false)} />}{" "}
      {authOpen && (
        <AuthModal
          onClose={closeAuth}
          onSkip={skipAuth}
          setToast={setToast}
        />
      )}{" "}
      {lightboxPost && (
        <ImageModal post={lightboxPost} onClose={() => setLightboxPost(null)} />
      )}{" "}
      {toast && (
        <div className="toast">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}

function Stories() {
  return (
    <div className="stories">
      {stories.map(([name, url]) => (
        <div className="story" key={name}>
          <div className={url ? "story-ring" : "story-add"}>
            {url ? <img src={url} alt={name} /> : <Plus />}
          </div>
          <span>{name}</span>
        </div>
      ))}
    </div>
  );
}
function QuickComposer({ onOpen }) {
  return (
    <section className="quick-composer">
      <img src={currentUser.avatar} alt="You" />
      <button className="composer-placeholder" onClick={onOpen}>
        What’s on your mind, Akash?
      </button>
      <div className="compose-types">
        <button onClick={onOpen}>
          <Image />
          Photo
        </button>
        <button onClick={onOpen}>
          <Video />
          Video
        </button>
        <button onClick={onOpen}>
          <MapPin />
          Location
        </button>
        <button className="post-now" onClick={onOpen}>
          Post <Send size={16} />
        </button>
      </div>
    </section>
  );
}
function PostCard({ post, onLike, onSave, onUpdate, onViewImage, setToast, session, canInteract, onRequireAuth }) {
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const comments = post.commentList || [];
  const publishComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    if (!canInteract) {
      onRequireAuth();
      setToast("Sign in or skip to comment");
      return;
    }
    const text = comment.trim();
    setSending(true);
    try {
      const response = await fetch(`${API_URL}/api/posts/${post.id}/comments`, {
        method: "POST",
        headers: authHeaders(session, true),
        body: JSON.stringify({ text }),
      }).catch(() => null);
      if (response?.ok) {
        const created = await response.json();
        onUpdate(post.id, {
          comments: post.comments + 1,
          commentList: [...comments, created],
        });
        setComment("");
        return;
      }
      if (!session) {
        const localComment = {
          id: `comment-${Date.now()}`,
          name: currentUser.name,
          avatar: currentUser.avatar,
          text,
          time: "Just now",
        };
        onUpdate(post.id, {
          comments: post.comments + 1,
          commentList: [...comments, localComment],
        });
        setComment("");
        return;
      }
      throw new Error("Could not publish comment");
    } catch {
      setToast("Comment could not be saved. Please try again.");
    } finally {
      setSending(false);
    }
  };
  return (
    <article className="post-card">
      <div className="post-head">
        <img src={post.author.avatar || currentUser.avatar} alt="" />
        <div>
          <strong>{post.author.name}</strong>
          <div className="post-meta">
            {post.createdAt} <span>•</span> <MapPin size={13} />
            {post.location || "Public"}
          </div>
        </div>
        <button className="more">
          <MoreHorizontal />
        </button>
      </div>
      <p className="caption">{post.caption}</p>
      <div className="tag-row">
        {post.tags.map((tag) => (
          <button key={tag}>#{tag}</button>
        ))}
      </div>
      <button
        type="button"
        className="post-image-trigger"
        onClick={() => onViewImage(post)}
        aria-label="View full image"
      >
        <img className="post-image" src={post.image} alt="Post visual" />
      </button>
      <div className="post-actions">
        <button className={post.isLiked ? "liked" : ""} onClick={onLike}>
          <Heart fill={post.isLiked ? "currentColor" : "none"} />
          <b>{fmt(post.likes)}</b>
        </button>
        <button
          onClick={() => document.getElementById(`comment-${post.id}`)?.focus()}
        >
          <MessageCircle />
          <b>{fmt(post.comments)}</b>
        </button>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(location.href);
            setToast("Post link copied to clipboard");
          }}
        >
          <Share2 />
          <span>Share</span>
        </button>
        <button className={post.isSaved ? "saved" : ""} onClick={onSave}>
          <Bookmark fill={post.isSaved ? "currentColor" : "none"} />
          <span>Save</span>
        </button>
      </div>
      <div className="comment-list">
        {comments.slice(0, 2).map((item) => (
          <div className="comment" key={item.id}>
            <img src={item.avatar || currentUser.avatar} alt="" />
            <div>
              <b>{item.name}</b>
              <span>{item.text}</span>
              <small>{item.time} · Reply</small>
            </div>
            <Heart size={16} />
          </div>
        ))}
      </div>
      <form className="comment-input" onSubmit={publishComment}>
        <img src={currentUser.avatar} alt="" />
        <input
          id={`comment-${post.id}`}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Add a comment..."
        />
        <button aria-label="Send comment" disabled={sending || !comment.trim()}>
          <Send size={18} />
        </button>
      </form>
    </article>
  );
}
function ProfileCard() {
  return (
    <section className="profile-card">
      <div className="cover"></div>
      <div className="profile-top">
        <img src={currentUser.avatar} alt="Akash Kirar" />
        <button>
          <Camera size={15} />
        </button>
      </div>
      <div className="profile-content">
        <div className="profile-name">
          <h2>
            Akash Kirar <CheckCircle2 />
          </h2>
          <button>Edit profile</button>
        </div>
        <p className="handle">@akashkirar</p>
        <p className="bio">
          B.Tech CSE | Developer | Photographer 📸
          <br />
          Sharing my journey, projects and moments. 💙
        </p>
        <div className="stats">
          <span>
            <b>128</b>Posts
          </span>
          <span>
            <b>5.6K</b>Followers
          </span>
          <span>
            <b>412</b>Following
          </span>
        </div>
        <div className="mini-gallery">
          {galleries.slice(0, 6).map((id) => (
            <img
              key={id}
              src={`https://images.unsplash.com/${id}?auto=format&fit=crop&w=150&q=75`}
              alt="Gallery"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
function SuggestionList({ setToast }) {
  const [following, setFollowing] = useState([]);
  return (
    <section className="side-card">
      <div className="side-title">
        <h3>People You May Know</h3>
        <button>See All</button>
      </div>
      {suggestions.map(([name, handle, mutual, avatar]) => (
        <div className="suggestion" key={handle}>
          <img src={avatar} alt="" />
          <div>
            <b>{name}</b>
            <span>{mutual}</span>
          </div>
          <button
            onClick={() => {
              setFollowing((all) =>
                all.includes(handle)
                  ? all.filter((x) => x !== handle)
                  : [...all, handle],
              );
              setToast(
                following.includes(handle)
                  ? `Unfollowed ${name}`
                  : `Following ${name}`,
              );
            }}
          >
            {following.includes(handle) ? "Following" : "Follow"}
          </button>
        </div>
      ))}
    </section>
  );
}
function Trending({ setQuery }) {
  return (
    <section className="side-card trending">
      <div className="side-title">
        <h3>Trending Tags</h3>
        <button>See All</button>
      </div>
      <div>
        {[
          "Travel",
          "Nature",
          "Photography",
          "Coding",
          "Tech",
          "Sunset",
          "Life",
        ].map((tag) => (
          <button key={tag} onClick={() => setQuery(tag)}>
            #{tag}
          </button>
        ))}
      </div>
    </section>
  );
}
function MobileNav({ active, setActive, onCreate, onMessages }) {
  return (
    <nav className="mobile-nav">
      <button
        className={active === "Home" ? "active" : ""}
        onClick={() => setActive("Home")}
      >
        <Home />
        <span>Home</span>
      </button>
      <button onClick={() => setActive("Explore")}>
        <Compass />
        <span>Explore</span>
      </button>
      <button className="mobile-create" onClick={onCreate}>
        <Plus />
      </button>
      <button onClick={onMessages}>
        <Bell />
        <span>Alerts</span>
      </button>
      <button
        className={active === "Notes" ? "active" : ""}
        onClick={() => setActive("Notes")}
      >
        <StickyNote />
        <span>Notes</span>
      </button>
      <button onClick={() => setActive("Profile")}>
        <User />
        <span>Profile</span>
      </button>
    </nav>
  );
}
function NotesSection({ notes, setNotes, query, onViewImage, setToast }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [image, setImage] = useState("");
  const [imageName, setImageName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const fileInput = useRef(null);

  const resetForm = () => {
    setTitle("");
    setBody("");
    setImage("");
    setImageName("");
    setEditingId(null);
    setError("");
    if (fileInput.current) fileInput.current.value = "";
  };

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file (JPG, PNG, WEBP or GIF).");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Image is too large. The maximum upload size is 1 MB.");
      event.target.value = "";
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setImage(dataUrl);
      setImageName(file.name);
      setError("");
    } catch {
      setError("Could not read the selected image.");
    }
  };

  const saveNote = (event) => {
    event.preventDefault();
    if (!title.trim() && !body.trim() && !image.trim()) {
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
      setNotes((prev) =>
        prev.map((note) =>
          note.id === editingId
            ? {
                ...note,
                title: title.trim(),
                body: body.trim(),
                image: image.trim(),
                updatedAt: `Edited ${timestamp}`,
              }
            : note,
        ),
      );
      setToast("Note updated");
    } else {
      const newNote = {
        id: `note-${Date.now()}`,
        title: title.trim(),
        body: body.trim(),
        image: image.trim(),
        pinned: false,
        createdAt: timestamp,
        createdAtMs: Date.now(),
      };
      setNotes((prev) => [newNote, ...prev]);
      setToast("Note saved");
    }
    resetForm();
  };

  const startEdit = (note) => {
    setEditingId(note.id);
    setTitle(note.title || "");
    setBody(note.body || "");
    setImage(note.image || "");
    setImageName("");
    setError("");
  };

  const togglePin = (id) => {
    setNotes((prev) =>
      prev.map((note) =>
        note.id === id ? { ...note, pinned: !note.pinned } : note,
      ),
    );
  };

  const deleteNote = (id) => {
    setNotes((prev) => prev.filter((note) => note.id !== id));
    if (editingId === id) resetForm();
    setToast("Note deleted");
  };

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...notes]
      .filter((note) =>
        !q || `${note.title} ${note.body}`.toLowerCase().includes(q),
      )
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [notes, query]);

  return (
    <section className="notes-section" aria-label="Personal Notes">
      <div className="notes-header">
        <div>
          <span className="eyebrow">PRIVATE WORKSPACE</span>
          <h2>Your Notes</h2>
          <p>Keep personal notes and images here — separate from your public posts feed.</p>
        </div>
        <span className="notes-total">{notes.length} {notes.length === 1 ? "note" : "notes"}</span>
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

      {filteredNotes.length ? (
        <div className="notes-grid">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              className={note.pinned ? "note-card pinned" : "note-card"}
            >
              <div className="note-card-head">
                <div>
                  {note.title && <h3>{note.title}</h3>}
                  <small>{note.updatedAt || note.createdAt}</small>
                </div>
                <div className="note-card-actions">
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
                  <img src={note.image} alt={note.title || "Note attachment"} />
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-search notes-empty">
          <StickyNote size={36} />
          <h2>{query ? "No matching notes" : "No notes yet"}</h2>
          <p>
            {query
              ? `No personal notes match “${query}”.`
              : "Add your first note above — with text, an uploaded image, or an image URL."}
          </p>
        </div>
      )}
    </section>
  );
}
function EmptySearch({ query }) {
  return (
    <div className="empty-search">
      <Search size={35} />
      <h2>No moments found</h2>
      <p>
        We couldn’t find posts matching “{query}”. Try a person, place, or tag.
      </p>
    </div>
  );
}
function CreatePost({ onClose, onPublish, session, canInteract, onRequireAuth }) {
  const [caption, setCaption] = useState("");
  const [image, setImage] = useState(
    "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=90",
  );
  const [location, setLocation] = useState("Bengaluru, India");
  const [visibility, setVisibility] = useState("Public");
  const [tags, setTags] = useState("Travel, Nature");
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef(null);
  const objectUrlRef = useRef("");

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  const previewFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file (JPG, PNG, WEBP or GIF).");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("Image is too large. The maximum upload size is 1 MB.");
      event.target.value = "";
      return;
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const previewUrl = URL.createObjectURL(file);
    objectUrlRef.current = previewUrl;
    setError("");
    setSelectedFile(file);
    setImage(previewUrl);
  };
  const publish = async (e) => {
    e.preventDefault();
    if (!canInteract) {
      onRequireAuth();
      return setError("Sign in or skip before sharing a post.");
    }
    if (!caption.trim() || !image.trim())
      return setError("Add a caption and a photo to share your moment.");
    setUploading(true);
    try {
      let imageValue = image.trim();
      // The compact data URL fallback keeps uploads working before a Storage bucket is configured.
      if (selectedFile) imageValue = await fileToDataUrl(selectedFile);
      const result = await fetch(`${API_URL}/api/posts`, {
        method: "POST",
        headers: authHeaders(session, true),
        body: JSON.stringify({
          caption,
          image: imageValue,
          location,
          visibility,
          tags: parseTags(tags),
        }),
      }).catch(() => null);
      if (result?.ok) {
        onPublish(await result.json());
        return;
      }
      if (!session) {
        onPublish({
          id: `guest-${Date.now()}`,
          author: currentUser,
          location: location.trim(),
          createdAt: "Just now",
          caption: caption.trim(),
          image: imageValue,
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
      setError(publishError.message || "We could not publish this post. Check your connection and try again.");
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
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">CREATE A MOMENT</span>
            <h2>Share with your world</h2>
          </div>
          <button type="button" className="close" onClick={onClose}>
            <X />
          </button>
        </div>
        <div className="upload-area">
          {image ? (
            <img src={image} alt="Post preview" />
          ) : (
            <div className="upload-empty" onClick={() => fileInput.current?.click()}>
              <Image size={28} />
              <span>Add an image or paste a URL below</span>
            </div>
          )}
          <label>
            <Camera size={19} /> Add image
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={previewFile} />
          </label>
        </div>
        <p className="upload-hint">JPG, PNG, WEBP or GIF — maximum size: <b>1 MB</b>.</p>
        <label className="field">
          <span>Photo URL</span>
          <input
            value={selectedFile ? "" : image}
            onChange={(e) => {
              if (objectUrlRef.current) {
                URL.revokeObjectURL(objectUrlRef.current);
                objectUrlRef.current = "";
              }
              setSelectedFile(null);
              setImage(e.target.value);
            }}
            placeholder={selectedFile ? `Selected file: ${selectedFile.name}` : "Paste an image URL"}
          />
        </label>
        <label className="field">
          <span>Caption</span>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            autoFocus
            placeholder="Tell your story..."
            maxLength="500"
          />
          <em>{caption.length}/500</em>
        </label>
        <div className="two-fields">
          <label className="field">
            <span>
              <MapPin size={15} /> Location
            </span>
            <input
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
        <button className="share-button" disabled={uploading}>
          <Send size={18} /> {uploading ? "Publishing…" : "Share Post"}
        </button>
      </form>
    </div>
  );
}
function MessageDrawer({ onClose }) {
  const chats = [
    [
      "Priya Sharma",
      "That looks amazing! 😍",
      "2m",
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80",
    ],
    [
      "Rohit Verma",
      "Are you visiting the trip?",
      "10m",
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80",
    ],
    [
      "Neha Singh",
      "Sure, let’s plan it!",
      "1h",
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=100&q=80",
    ],
  ];
  return (
    <div className="drawer-backdrop" onMouseDown={onClose}>
      <aside
        className="message-drawer"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="drawer-head">
          <div>
            <span className="eyebrow">INBOX</span>
            <h2>Messages</h2>
          </div>
          <button className="close" onClick={onClose}>
            <X />
          </button>
        </div>
        <label className="drawer-search">
          <Search size={18} />
          <input placeholder="Search messages..." />
        </label>
        {chats.map(([name, message, time, avatar]) => (
          <button className="chat" key={name}>
            <img src={avatar} alt="" />
            <span>
              <b>{name}</b>
              <small>{message}</small>
            </span>
            <time>{time}</time>
          </button>
        ))}
        <button className="new-message">
          <Plus /> New message
        </button>
      </aside>
    </div>
  );
}
function AuthModal({ onClose, onSkip, setToast }) {
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const action = mode === "signin"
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
      <form className="auth-modal" onSubmit={submit} onMouseDown={(event) => event.stopPropagation()}>
        <button type="button" className="auth-skip" onClick={onSkip}>Skip for now <X size={17} /></button>
        <Logo />
        <h2>{mode === "signin" ? "Welcome back" : "Create your account"}</h2>
        <p>{mode === "signin" ? "Sign in to post, comment, like and save moments." : "Join Limit and start sharing your moments."}</p>
        {mode === "signup" && <label className="field"><span>Name</span><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength="60" /></label>}
        <label className="field"><span>Email</span><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>
        <label className="field"><span>Password</span><input required type="password" minLength="6" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" /></label>
        {error && <p className="form-error">{error}</p>}
        {needsEmailConfirmation && <button type="button" className="auth-switch resend-confirmation" onClick={resendConfirmation} disabled={resending}>{resending ? "Sending confirmation…" : "Resend confirmation email"}</button>}
        <button className="share-button" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button>
        <button type="button" className="auth-switch" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}>
          {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
        </button>
      </form>
    </div>
  );
}
function NotificationPanel({ onClose }) {
  return (
    <div className="notification-panel">
      <div className="side-title">
        <h3>Notifications</h3>
        <button onClick={onClose}>Mark all read</button>
      </div>
      <p>
        <Heart fill="currentColor" /> Priya liked your mountain post{" "}
        <time>2m</time>
      </p>
      <p>
        <Users /> Riya Singh started following you <time>18m</time>
      </p>
      <p>
        <MessageCircle /> Mohan commented on your photo <time>1h</time>
      </p>
    </div>
  );
}
function ImageModal({ post, onClose }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="lightbox-backdrop"
      onMouseDown={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Full image preview"
    >
      <div className="lightbox-content" onMouseDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="lightbox-close"
          onClick={onClose}
          aria-label="Close full image"
        >
          <X size={20} />
        </button>
        <img
          className="lightbox-image"
          src={post.image}
          alt={post.caption || "Full post visual"}
        />
        {(post.author?.name || post.caption) && (
          <div className="lightbox-caption">
            {post.author?.name && <strong>{post.author.name}</strong>}
            {post.caption && <span>{post.caption}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
export default App;

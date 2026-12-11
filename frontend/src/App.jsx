import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Bookmark,
  Camera,
  CheckCircle2,
  Compass,
  Heart,
  Home,
  Image,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Share2,
  Sparkles,
  StickyNote,
  Sun,
  Trash2,
  User,
  Users,
  Video,
  X,
} from "lucide-react";
import { supabase } from "./lib/supabase";
const NotesSection = lazy(() => import("./components/NotesSection.jsx"));
const AskAISection = lazy(() => import("./components/AskAISection.jsx"));
import {
  AuthModal,
  CreatePost,
  CreatorModal,
  EditProfileModal,
  FollowingModal,
  ImageModal,
  Logo,
  MessageDrawer,
  ReportModal,
  SettingsModal,
  StoryModal,
} from "./components/Modals.jsx";
import {
  API_URL,
  BLOCKED_KEY,
  CHATS_KEY,
  FOLLOWING_KEY,
  GUEST_POSTS_KEY,
  INTERESTS_KEY,
  NOTES_KEY,
  NOTIFICATIONS_KEY,
  ONBOARDING_KEY,
  PROFILE_KEY,
  REPORTED_KEY,
  SETTINGS_KEY,
  STORY_KEY,
  THEME_KEY,
  authHeaders,
  collectCreators,
  copyTextToClipboard,
  currentUser,
  defaultNotifications,
  defaultProfile,
  defaultSettings,
  fallbackPosts,
  fmt,
  getFilterCss,
  isOwnAuthor,
  isVideoMedia,
  mergePosts,
  processImageFile,
  readJsonStorage,
  safeCssImageUrl,
  safeWebsiteUrl,
  scopedStorageKey,
  stories,
  storyPhotos,
  writeJsonStorage,
} from "./data/appData.js";
import { INTEREST_TOPICS, rankForYouPosts } from "./utils/feedRanking.js";

const navItems = [
  [Home, "Home"],
  [Compass, "Explore"],
  [MessageCircle, "Messages"],
  [Bell, "Notifications"],
  [Bookmark, "Saved"],
  [StickyNote, "Notes"],
  [Sparkles, "Ask AI"],
  [User, "Profile"],
];

const readGuestPosts = () => {
  const parsed = readJsonStorage(GUEST_POSTS_KEY, []);
  return Array.isArray(parsed) ? parsed : [];
};

const saveGuestPost = (post) => {
  const existing = readGuestPosts().filter((item) => item.id !== post.id);
  writeJsonStorage(GUEST_POSTS_KEY, [post, ...existing].slice(0, 15));
};

const readNotes = (userId) => {
  const parsed = readJsonStorage(scopedStorageKey(NOTES_KEY, userId), []);
  return Array.isArray(parsed) ? parsed : [];
};

const readProfile = (userId) => ({
  ...defaultProfile,
  ...readJsonStorage(scopedStorageKey(PROFILE_KEY, userId), {}),
});

const readSettings = (userId) => ({
  ...defaultSettings,
  ...readJsonStorage(scopedStorageKey(SETTINGS_KEY, userId), {}),
});

const countUnreadChats = (chats) => {
  if (!Array.isArray(chats)) return 0;
  return chats.reduce((sum, chat) => {
    if (typeof chat.unread === "number") return sum + chat.unread;
    return sum + (chat.messages?.some((m) => m.from !== "me") ? 1 : 0);
  }, 0);
};

const getInitialTheme = () => {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};

function App() {
  const [posts, setPosts] = useState(() => mergePosts(readGuestPosts(), fallbackPosts));
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState("");
  const [active, setActive] = useState("Home");
  const [query, setQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [composer, setComposer] = useState(false);
  const [composerFocus, setComposerFocus] = useState("caption");
  const [composerDraft, setComposerDraft] = useState(null);
  const [editingPost, setEditingPost] = useState(null);
  const [reportingPost, setReportingPost] = useState(null);
  const [messages, setMessages] = useState(false);
  const [chatTarget, setChatTarget] = useState(null);
  const [notifications, setNotifications] = useState(false);
  const [session, setSession] = useState(null);
  const userId = session?.user?.id || null;
  const [notificationsList, setNotificationsList] = useState(() =>
    readJsonStorage(scopedStorageKey(NOTIFICATIONS_KEY, null), defaultNotifications),
  );
  const [toast, setToast] = useState("");
  const [guestMode, setGuestMode] = useState(false);
  const [pendingComposer, setPendingComposer] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [lightboxPost, setLightboxPost] = useState(null);
  const [creatorProfile, setCreatorProfile] = useState(null);
  const [followingOpen, setFollowingOpen] = useState(false);
  const [theme, setTheme] = useState(getInitialTheme);
  const [notes, setNotes] = useState(() => readNotes(null));
  const [profile, setProfile] = useState(() => readProfile(null));
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [settings, setSettings] = useState(() => readSettings(null));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [feedTab, setFeedTab] = useState("For You");
  const [gridView, setGridView] = useState(false);
  const [following, setFollowing] = useState(() =>
    readJsonStorage(scopedStorageKey(FOLLOWING_KEY, null), ["@nishakapoor"]),
  );
  const [blockedHandles, setBlockedHandles] = useState(() =>
    readJsonStorage(scopedStorageKey(BLOCKED_KEY, null), []),
  );
  const [reportedIds, setReportedIds] = useState(() =>
    readJsonStorage(scopedStorageKey(REPORTED_KEY, null), []),
  );
  const [interests, setInterests] = useState(() =>
    readJsonStorage(scopedStorageKey(INTERESTS_KEY, null), []),
  );
  const [onboardingDismissed, setOnboardingDismissed] = useState(() =>
    Boolean(readJsonStorage(scopedStorageKey(ONBOARDING_KEY, null), false)),
  );
  const [unreadMessages, setUnreadMessages] = useState(() =>
    countUnreadChats(readJsonStorage(scopedStorageKey(CHATS_KEY, null), [])),
  );
  const [activeStory, setActiveStory] = useState(null);
  const [customStory, setCustomStory] = useState(() =>
    readJsonStorage(scopedStorageKey(STORY_KEY, null), null),
  );
  const [exploreTag, setExploreTag] = useState("All");
  const searchInputRef = useRef(null);
  const notifWrapRef = useRef(null);

  const canInteract = Boolean(session || guestMode);
  const unreadNotifications = notificationsList.some((item) => item.unread);
  const savedCount = posts.filter((post) => post.isSaved).length;
  const creators = useMemo(
    () => collectCreators(posts, profile.handle),
    [posts, profile.handle],
  );
  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const pushNotification = (type, text, postId = null, creator = null) => {
    setNotificationsList((prev) =>
      [
        {
          id: `notif-${Date.now()}`,
          type,
          text,
          time: "Just now",
          unread: true,
          postId,
          creator,
        },
        ...prev,
      ].slice(0, 20),
    );
  };

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 650) {
        setMobileMenu(false);
        setMobileSearchOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.innerWidth <= 650) setMobileSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 0);
      }
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!notifications) return;
    const onPointerDown = (event) => {
      if (notifWrapRef.current && !notifWrapRef.current.contains(event.target)) {
        setNotifications(false);
      }
    };
    const onEsc = (event) => {
      if (event.key === "Escape") setNotifications(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onEsc);
    };
  }, [notifications]);

  useEffect(() => {
    setNotes(readNotes(userId));
    setProfile(readProfile(userId));
    setSettings(readSettings(userId));
    setFollowing(readJsonStorage(scopedStorageKey(FOLLOWING_KEY, userId), ["@nishakapoor"]));
    setBlockedHandles(readJsonStorage(scopedStorageKey(BLOCKED_KEY, userId), []));
    setReportedIds(readJsonStorage(scopedStorageKey(REPORTED_KEY, userId), []));
    setInterests(readJsonStorage(scopedStorageKey(INTERESTS_KEY, userId), []));
    setOnboardingDismissed(
      Boolean(readJsonStorage(scopedStorageKey(ONBOARDING_KEY, userId), false)),
    );
    setNotificationsList(
      readJsonStorage(scopedStorageKey(NOTIFICATIONS_KEY, userId), defaultNotifications),
    );
    setCustomStory(readJsonStorage(scopedStorageKey(STORY_KEY, userId), null));
    setUnreadMessages(
      countUnreadChats(readJsonStorage(scopedStorageKey(CHATS_KEY, userId), [])),
    );
  }, [userId]);

  useEffect(
    () => writeJsonStorage(scopedStorageKey(NOTIFICATIONS_KEY, userId), notificationsList),
    [notificationsList, userId],
  );
  useEffect(
    () => writeJsonStorage(scopedStorageKey(FOLLOWING_KEY, userId), following),
    [following, userId],
  );
  useEffect(
    () => writeJsonStorage(scopedStorageKey(BLOCKED_KEY, userId), blockedHandles),
    [blockedHandles, userId],
  );
  useEffect(
    () => writeJsonStorage(scopedStorageKey(REPORTED_KEY, userId), reportedIds),
    [reportedIds, userId],
  );
  useEffect(
    () => writeJsonStorage(scopedStorageKey(INTERESTS_KEY, userId), interests),
    [interests, userId],
  );
  useEffect(
    () => writeJsonStorage(scopedStorageKey(ONBOARDING_KEY, userId), onboardingDismissed),
    [onboardingDismissed, userId],
  );
  useEffect(
    () => writeJsonStorage(scopedStorageKey(SETTINGS_KEY, userId), settings),
    [settings, userId],
  );
  useEffect(
    () => writeJsonStorage(scopedStorageKey(PROFILE_KEY, userId), profile),
    [profile, userId],
  );
  useEffect(
    () => writeJsonStorage(scopedStorageKey(NOTES_KEY, userId), notes),
    [notes, userId],
  );

  useEffect(() => {
    try {
      const key = scopedStorageKey(STORY_KEY, userId);
      if (customStory) localStorage.setItem(key, JSON.stringify(customStory));
      else localStorage.removeItem(key);
    } catch {
      // Ignore storage errors.
    }
  }, [customStory, userId]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors.
    }
  }, [theme]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const loadFeed = useCallback(async () => {
    setFeedLoading(true);
    setFeedError("");
    try {
      const [feedRes, profileRes, followingRes, safetyRes, notesRes, notifRes, chatsRes] =
        await Promise.all([
          fetch(`${API_URL}/api/feed`, { headers: authHeaders(session) }),
          fetch(`${API_URL}/api/profile`, { headers: authHeaders(session) }).catch(() => null),
          fetch(`${API_URL}/api/following`, { headers: authHeaders(session) }).catch(() => null),
          fetch(`${API_URL}/api/safety`, { headers: authHeaders(session) }).catch(() => null),
          fetch(`${API_URL}/api/notes`, { headers: authHeaders(session) }).catch(() => null),
          fetch(`${API_URL}/api/notifications`, { headers: authHeaders(session) }).catch(() => null),
          fetch(`${API_URL}/api/chats`, { headers: authHeaders(session) }).catch(() => null),
        ]);
      if (!feedRes.ok) throw new Error("Could not load feed from server");
      const data = await feedRes.json();
      if (Array.isArray(data) && (data.length || session)) {
        const nextPosts = session ? data : mergePosts(data, readGuestPosts());
        setPosts(nextPosts);
        const deepPostId = new URLSearchParams(window.location.search).get("post");
        if (deepPostId) {
          const found = nextPosts.find((p) => p.id === deepPostId);
          if (found) setLightboxPost(found);
        }
      }
      if (profileRes?.ok) {
        const remoteProfile = await profileRes.json().catch(() => null);
        if (remoteProfile?.name) {
          setProfile((prev) => ({
            ...prev,
            ...remoteProfile,
            avatar: remoteProfile.avatar || prev.avatar,
            cover: remoteProfile.cover || prev.cover,
          }));
        }
      }
      if (followingRes?.ok && !session) {
        const remoteFollow = await followingRes.json().catch(() => null);
        if (Array.isArray(remoteFollow?.following)) {
          setFollowing(remoteFollow.following);
        }
      }
      if (safetyRes?.ok && !session) {
        const safety = await safetyRes.json().catch(() => null);
        if (safety) {
          if (Array.isArray(safety.blockedHandles)) setBlockedHandles(safety.blockedHandles);
          if (Array.isArray(safety.reportedPostIds)) setReportedIds(safety.reportedPostIds);
          if (Array.isArray(safety.interests) && safety.interests.length) {
            setInterests(safety.interests);
          }
        }
      }
      if (notesRes?.ok && !session) {
        const remoteNotes = await notesRes.json().catch(() => null);
        if (Array.isArray(remoteNotes) && remoteNotes.length) {
          setNotes((prev) => {
            const seen = new Set(prev.map((n) => n.id));
            return [...prev, ...remoteNotes.filter((n) => !seen.has(n.id))];
          });
        }
      }
      if (notifRes?.ok && !session) {
        const remoteNotifs = await notifRes.json().catch(() => null);
        if (Array.isArray(remoteNotifs)) {
          setNotificationsList(remoteNotifs);
        }
      }
      if (chatsRes?.ok && !session) {
        const remoteChats = await chatsRes.json().catch(() => null);
        if (Array.isArray(remoteChats) && remoteChats.length) {
          setUnreadMessages(countUnreadChats(remoteChats));
        }
      }
    } catch {
      if (session) setFeedError("Could not refresh your feed right now.");
    } finally {
      setFeedLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const updateSetting = (key, value) =>
    setSettings((prev) => ({ ...prev, [key]: value }));

  const clearGuestPosts = () => {
    try {
      localStorage.removeItem(GUEST_POSTS_KEY);
    } catch {
      // Ignore storage errors.
    }
    setPosts(fallbackPosts);
    setToast("Guest posts cleared");
  };

  const clearAllNotes = () => {
    setNotes([]);
    try {
      localStorage.removeItem(scopedStorageKey(NOTES_KEY, userId));
    } catch {
      // Ignore storage errors.
    }
    setToast("Private notes cleared");
  };

  const resetPreferences = () => {
    setSettings(defaultSettings);
    setTheme("light");
    setProfile(defaultProfile);
    setBlockedHandles([]);
    try {
      localStorage.removeItem(scopedStorageKey(SETTINGS_KEY, userId));
      localStorage.removeItem(scopedStorageKey(PROFILE_KEY, userId));
      localStorage.removeItem(scopedStorageKey(BLOCKED_KEY, userId));
    } catch {
      // Ignore storage errors.
    }
    setToast("Preferences reset to defaults");
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setToast(error.message || "Could not sign out right now.");
      return;
    }
    setGuestMode(false);
    setSettingsOpen(false);
    setToast("Signed out cleanly");
  };

  const ownsPost = useCallback(
    (author) => isOwnAuthor(author, profile, session),
    [profile, session],
  );

  const updateProfileFields = async (patch) => {
    let nextProfile;
    setProfile((prev) => {
      nextProfile = { ...prev, ...patch };
      setPosts((all) =>
        all.map((post) =>
          ownsPost(post.author)
            ? {
                ...post,
                author: {
                  ...post.author,
                  name: nextProfile.name,
                  handle: nextProfile.handle,
                  avatar: nextProfile.avatar,
                },
              }
            : post,
        ),
      );
      return nextProfile;
    });
    const res = await fetch(`${API_URL}/api/profile`, {
      method: "PATCH",
      headers: authHeaders(session, true),
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (res?.ok) {
      const saved = await res.json().catch(() => null);
      if (saved?.name) {
        setProfile((prev) => ({
          ...prev,
          ...saved,
          avatar: saved.avatar || prev.avatar,
          cover: saved.cover || prev.cover,
        }));
      }
    }
  };

  const handleProfilePhotoFile = async (file, field) => {
    if (!file) return;
    try {
      const dataUrl = await processImageFile(file);
      await updateProfileFields({ [field]: dataUrl });
      pushNotification(
        "profile",
        field === "cover" ? "Updated your cover photo" : "Updated your profile photo",
      );
      setToast(
        field === "cover" ? "Cover photo updated ✨" : "Profile photo updated ✨",
      );
    } catch (uploadError) {
      setToast(uploadError.message || "Could not update photo. Please try again.");
    }
  };

  const openComposer = (focusTarget = "caption") => {
    if (!canInteract) {
      setPendingComposer(true);
      setAuthOpen(true);
      setToast("Sign in or skip to share a post");
      return;
    }
    setEditingPost(null);
    setComposerFocus(typeof focusTarget === "string" ? focusTarget : "caption");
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

  const visiblePosts = useMemo(
    () =>
      posts.filter((post) => {
        if (reportedIds.includes(post.id)) return false;
        const handle = post.author?.handle;
        if (handle && blockedHandles.includes(handle)) return false;
        const own = ownsPost(post.author);
        if (post.visibility === "Only me" && !own) return false;
        if (
          post.visibility === "Followers only" &&
          !own &&
          !following.includes(handle)
        ) {
          return false;
        }
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return `${post.author.name} ${post.author.handle || ""} ${post.location || ""} ${post.caption} ${post.tags.join(" ")}`
          .toLowerCase()
          .includes(q);
      }),
    [posts, reportedIds, blockedHandles, following, ownsPost, query],
  );

  const searchCreators = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return creators
      .filter((c) => `${c.name} ${c.handle} ${c.bio || ""}`.toLowerCase().includes(q))
      .slice(0, 4);
  }, [creators, query]);

  const searchTags = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#+/, "");
    if (!q) return [];
    const matched = new Set();
    for (const post of posts) {
      for (const tag of post.tags || []) {
        if (tag.toLowerCase().includes(q)) matched.add(tag);
      }
    }
    return [...matched].slice(0, 5);
  }, [posts, query]);

  const feedPosts = useMemo(() => {
    if (active === "Saved") return visiblePosts.filter((post) => post.isSaved);
    if (feedTab === "Following") {
      return visiblePosts.filter(
        (post) => ownsPost(post.author) || following.includes(post.author?.handle),
      );
    }
    if (feedTab === "Trending") {
      return [...visiblePosts].sort(
        (a, b) =>
          (b.likes || 0) + (b.comments || 0) * 2 - ((a.likes || 0) + (a.comments || 0) * 2),
      );
    }
    return rankForYouPosts(visiblePosts, { following, interests, ownsPost });
  }, [active, feedTab, following, interests, ownsPost, visiblePosts]);

  const updatePost = (id, patch) => {
    setPosts((all) =>
      all.map((post) => (post.id === id ? { ...post, ...patch } : post)),
    );
    if (!session) {
      const guest = readGuestPosts().map((post) =>
        post.id === id ? { ...post, ...patch } : post,
      );
      writeJsonStorage(GUEST_POSTS_KEY, guest);
    }
  };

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
      likes: Math.max(0, post.likes + (liked ? 1 : -1)),
    });
    if (liked) {
      pushNotification("like", `You liked ${post.author.name}'s post`, post.id);
    }
    const response = await fetch(`${API_URL}/api/posts/${post.id}/like`, {
      method: "PATCH",
      headers: authHeaders(session),
    }).catch(() => null);
    if (session && !response?.ok) {
      updatePost(post.id, { isLiked: post.isLiked, likes: post.likes });
    }
  };

  const toggleSave = async (post) => {
    if (!requireSession()) return;
    const nextSaved = !post.isSaved;
    updatePost(post.id, { isSaved: nextSaved });
    setToast(nextSaved ? "Saved to your collection" : "Removed from saved posts");
    if (nextSaved) {
      pushNotification("save", `Saved ${post.author.name}'s moment`, post.id);
    }
    const response = await fetch(`${API_URL}/api/posts/${post.id}/save`, {
      method: "PATCH",
      headers: authHeaders(session),
    }).catch(() => null);
    if (session && !response?.ok) updatePost(post.id, { isSaved: post.isSaved });
  };

  const submitCommentForPost = async (post, rawText, parentId = null) => {
    const text = rawText.trim();
    if (!text) return false;
    if (!canInteract) {
      setAuthOpen(true);
      setToast("Sign in or skip to comment");
      return false;
    }
    const comments = post.commentList || [];
    const response = await fetch(`${API_URL}/api/posts/${post.id}/comments`, {
      method: "POST",
      headers: authHeaders(session, true),
      body: JSON.stringify({ text, parentId }),
    }).catch(() => null);

    const mergeCreated = (created) => {
      let nextList;
      if (parentId) {
        let matched = false;
        nextList = comments.map((item) => {
          if (item.id === parentId) {
            matched = true;
            return { ...item, replies: [...(item.replies || []), created] };
          }
          return item;
        });
        if (!matched) nextList = [...comments, created];
      } else {
        nextList = [...comments, created];
      }
      updatePost(post.id, {
        comments: (post.comments || 0) + 1,
        commentList: nextList,
      });
    };

    if (response?.ok) {
      const created = await response.json();
      mergeCreated(created);
      pushNotification("comment", `Commented on ${post.author.name}'s post`, post.id);
      return true;
    }
    if (!session && !response) {
      const localComment = {
        id: `comment-${Date.now()}`,
        authorId: "akash",
        name: profile.name,
        avatar: profile.avatar,
        text,
        time: "Just now",
        likes: 0,
        isLiked: false,
        replies: [],
      };
      mergeCreated(localComment);
      pushNotification("comment", `Commented on ${post.author.name}'s post`, post.id);
      return true;
    }
    setToast("Comment could not be saved. Please try again.");
    return false;
  };

  const toggleCommentLike = async (post, commentId) => {
    if (!requireSession()) return;
    const toggleTree = (list = []) =>
      list.map((item) => {
        if (item.id === commentId) {
          const liked = !item.isLiked;
          return {
            ...item,
            isLiked: liked,
            likes: Math.max(0, (item.likes || 0) + (liked ? 1 : -1)),
          };
        }
        return item.replies?.length
          ? { ...item, replies: toggleTree(item.replies) }
          : item;
      });
    updatePost(post.id, { commentList: toggleTree(post.commentList || []) });
    await fetch(`${API_URL}/api/posts/${post.id}/comments/${commentId}/like`, {
      method: "PATCH",
      headers: authHeaders(session),
    }).catch(() => null);
  };

  const deleteComment = async (post, commentId) => {
    if (!requireSession()) return;
    let removed = 0;
    const prune = (list = []) =>
      list.reduce((acc, item) => {
        if (item.id === commentId) {
          removed += 1 + (item.replies?.length || 0);
          return acc;
        }
        const nextReplies = item.replies?.length ? prune(item.replies) : item.replies;
        acc.push(nextReplies !== item.replies ? { ...item, replies: nextReplies } : item);
        return acc;
      }, []);
    const nextList = prune(post.commentList || []);
    const res = await fetch(`${API_URL}/api/posts/${post.id}/comments/${commentId}`, {
      method: "DELETE",
      headers: authHeaders(session),
    }).catch(() => null);
    if (res && !res.ok && res.status !== 404) {
      setToast("Could not delete comment.");
      return;
    }
    updatePost(post.id, {
      comments: Math.max(0, (post.comments || nextList.length + removed) - removed),
      commentList: nextList,
    });
    setToast("Comment deleted");
  };

  const addPost = (post) => {
    if (!session) saveGuestPost(post);
    setPosts((items) => [post, ...items]);
    setComposer(false);
    pushNotification("post", "Shared a new moment to your feed", post.id);
    setToast("Your moment has been shared ✨");
  };

  const saveEditedPost = (id, patch) => {
    updatePost(id, patch);
    setEditingPost(null);
    setComposer(false);
    setToast("Post updated ✨");
  };

  const deletePost = async (id) => {
    if (!requireSession()) return;
    const previousPosts = posts;
    setPosts((all) => all.filter((post) => post.id !== id));
    const res = await fetch(`${API_URL}/api/posts/${id}`, {
      method: "DELETE",
      headers: authHeaders(session),
    }).catch(() => null);
    if (res && !res.ok) {
      setPosts(previousPosts);
      const errData = await res.json().catch(() => null);
      setToast(errData?.message || "Could not delete post.");
      return;
    }
    try {
      const updated = readGuestPosts().filter((post) => post.id !== id);
      localStorage.setItem(GUEST_POSTS_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors.
    }
    setToast("Post deleted");
  };

  const toggleFollow = (handle, displayName) => {
    if (!requireSession()) return;
    const already = following.includes(handle);
    setFollowing((all) =>
      already ? all.filter((x) => x !== handle) : [...all, handle],
    );
    fetch(`${API_URL}/api/following/toggle`, {
      method: "POST",
      headers: authHeaders(session, true),
      body: JSON.stringify({ handle }),
    }).catch(() => null);
    if (!already) {
      pushNotification("follow", `Started following ${displayName}`, null, {
        name: displayName,
        handle,
      });
    }
    setToast(already ? `Unfollowed ${displayName}` : `Following ${displayName}`);
  };

  const blockCreator = (author) => {
    if (!author?.handle) return;
    setBlockedHandles((all) =>
      all.includes(author.handle) ? all : [...all, author.handle],
    );
    fetch(`${API_URL}/api/blocks/toggle`, {
      method: "POST",
      headers: authHeaders(session, true),
      body: JSON.stringify({ handle: author.handle }),
    }).catch(() => {});
    setToast(`Muted & blocked ${author.name}. Manage in Settings.`);
  };

  const submitReport = async (postId, reason, details) => {
    setReportedIds((all) => (all.includes(postId) ? all : [...all, postId]));
    await fetch(`${API_URL}/api/reports`, {
      method: "POST",
      headers: authHeaders(session, true),
      body: JSON.stringify({ postId, reason, details }),
    }).catch(() => {});
    setToast("Report submitted and post hidden");
  };

  const toggleInterest = (topic) => {
    setInterests((prev) => {
      const next = prev.includes(topic)
        ? prev.filter((item) => item !== topic)
        : [...prev, topic];
      fetch(`${API_URL}/api/interests`, {
        method: "POST",
        headers: authHeaders(session, true),
        body: JSON.stringify({ interests: next }),
      }).catch(() => {});
      return next;
    });
  };

  const savePostToNotes = (post) => {
    const timestamp = new Date().toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const nextNote = {
      id: `note-${Date.now()}`,
      title: `Idea from ${post.author?.name || "Limit"}`,
      body: `${post.caption || ""}${post.tags?.length ? `\n\nTags: ${post.tags.map((t) => `#${t}`).join(" ")}` : ""}`.trim(),
      image: post.image || "",
      color: "purple",
      pinned: false,
      createdAt: timestamp,
      createdAtMs: Date.now(),
    };
    setNotes((prev) => [nextNote, ...prev]);
    fetch(`${API_URL}/api/notes`, {
      method: "POST",
      headers: authHeaders(session, true),
      body: JSON.stringify(nextNote),
    }).catch(() => {});
    setToast("Saved inspiration to your private Notes ✨");
  };

  const promoteNoteToPost = (note) => {
    const draft = {
      caption: [note.title, note.body].filter(Boolean).join(" — ").slice(0, 500),
      image: note.image || "",
      tags: "Notes, Moment",
    };
    setComposerDraft(draft);
    if (!canInteract) {
      setPendingComposer(true);
      setAuthOpen(true);
      setToast("Sign in or skip to turn your note into a post");
      return;
    }
    setEditingPost(null);
    setComposerFocus("caption");
    setComposer(true);
  };

  const handleUploadStory = async (file) => {
    if (!file) return;
    if (!requireSession()) return;
    try {
      const dataUrl = await processImageFile(file);
      const nextStory = { name: "Your story", url: dataUrl, avatar: profile.avatar };
      setCustomStory(nextStory);
      setActiveStory(nextStory);
      setToast("Story added ✨");
    } catch (uploadError) {
      setToast(uploadError.message || "Could not upload story.");
    }
  };

  const openCreator = (author) => {
    if (ownsPost(author)) {
      setActive("Profile");
      return;
    }
    setCreatorProfile(author);
  };

  const openMessageWith = (recipient) => {
    setChatTarget(recipient);
    setMessages(true);
  };

  const handleChatsChange = useCallback((nextChats) => {
    setUnreadMessages(countUnreadChats(nextChats));
  }, []);

  return (
    <div className={settings.compactFeed ? "app-shell compact" : "app-shell"}>
      <header className="topbar">
        <Logo />
        <label className={mobileSearchOpen ? "search mobile-open" : "search"}>
          <Search size={19} />
          <input
            ref={searchInputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, photos, or tags..."
          />
          {query ? (
            <button
              type="button"
              className="search-clear"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          ) : (
            <kbd>Ctrl K</kbd>
          )}
        </label>
        <div className="header-actions">
          <button
            type="button"
            className="icon-button mobile-only-btn"
            onClick={() => {
              setMobileSearchOpen((open) => !open);
              setTimeout(() => searchInputRef.current?.focus(), 0);
            }}
            aria-label={mobileSearchOpen ? "Close search" : "Search"}
            aria-expanded={mobileSearchOpen}
            title="Search"
          >
            {mobileSearchOpen ? <X size={19} /> : <Search size={19} />}
          </button>
          <button
            type="button"
            className="icon-button mobile-hide"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button
            type="button"
            className="icon-button desktop-only"
            onClick={() => openComposer("caption")}
            aria-label="Create post"
          >
            <Plus />
          </button>
          <div className="notif-anchor" ref={notifWrapRef}>
            <button
              type="button"
              className="icon-button notification-button mobile-hide"
              onClick={() => setNotifications(!notifications)}
              aria-label="Notifications"
              aria-expanded={notifications}
            >
              <Bell />
              {settings.pushNotifications && unreadNotifications && <i />}
            </button>
            {notifications && (
              <NotificationPanel
                items={notificationsList}
                unread={unreadNotifications}
                onMarkRead={(id) => {
                  setNotificationsList((all) =>
                    all.map((item) => (item.id === id ? { ...item, unread: false } : item)),
                  );
                  fetch(`${API_URL}/api/notifications/read`, {
                    method: "POST",
                    headers: authHeaders(session, true),
                    body: JSON.stringify({ id }),
                  }).catch(() => {});
                  const found = notificationsList.find((item) => item.id === id);
                  if (found?.postId) {
                    const targetPost = posts.find((p) => p.id === found.postId);
                    if (targetPost) setLightboxPost(targetPost);
                  } else if (found?.creator) {
                    openCreator(found.creator);
                  }
                  setNotifications(false);
                }}
                onMarkAllRead={() => {
                  setNotificationsList((all) =>
                    all.map((item) => ({ ...item, unread: false })),
                  );
                  fetch(`${API_URL}/api/notifications/read`, {
                    method: "POST",
                    headers: authHeaders(session, true),
                    body: JSON.stringify({}),
                  }).catch(() => {});
                  setToast("All notifications marked as read");
                }}
                onClearAll={() => {
                  setNotificationsList([]);
                  fetch(`${API_URL}/api/notifications`, {
                    method: "DELETE",
                    headers: authHeaders(session),
                  }).catch(() => {});
                  setToast("Notifications cleared");
                }}
                onClose={() => setNotifications(false)}
              />
            )}
          </div>
          <button
            type="button"
            className="icon-button mobile-hide"
            onClick={() => {
              setChatTarget(null);
              setMessages(true);
            }}
            aria-label="Messages"
          >
            <MessageCircle />
          </button>
          {session ? (
            <>
              <img
                src={session.user.user_metadata?.avatar_url || profile.avatar}
                className="header-avatar"
                alt="Profile"
              />
              <button
                type="button"
                className="auth-link"
                onClick={handleSignOut}
              >
                <LogOut size={16} /> Sign out
              </button>
            </>
          ) : (
            <button
              type="button"
              className="auth-link primary"
              onClick={() => setAuthOpen(true)}
            >
              <LogIn size={16} /> Sign in
            </button>
          )}
          <button
            type="button"
            className="icon-button mobile-only-btn"
            onClick={() => setMobileMenu(true)}
            aria-label="Open menu"
            title="Menu"
          >
            <Menu size={21} />
          </button>
        </div>
      </header>
      <div className="page-layout">
        <aside className="sidebar">
          <SidebarContent
            active={active}
            setActive={setActive}
            notesCount={notes.length}
            savedCount={savedCount}
            unreadMessages={unreadMessages}
            theme={theme}
            onToggleTheme={toggleTheme}
            settingsOpen={settingsOpen}
            onOpenCreate={() => openComposer("caption")}
            onOpenMessages={() => {
              setChatTarget(null);
              setMessages(true);
            }}
            onOpenNotifications={() => setNotifications(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            showPromo
          />
        </aside>
        <main className="feed">
          {active === "Notes" ? (
            <Suspense fallback={<div className="empty-search">Loading notes…</div>}>
              <NotesSection
                notes={notes}
                setNotes={setNotes}
                query={query}
                session={session}
                onPromoteToPost={promoteNoteToPost}
                onViewImage={setLightboxPost}
                setToast={setToast}
              />
            </Suspense>
          ) : active === "Ask AI" ? (
            <Suspense fallback={<div className="empty-search">Loading Ask AI…</div>}>
              <AskAISection
                notes={notes}
                posts={posts}
                session={session}
                onOpenNotes={() => setActive("Notes")}
                onViewImage={setLightboxPost}
              />
            </Suspense>
          ) : active === "Profile" ? (
            <ProfileSection
              profile={profile}
              posts={posts}
              session={session}
              following={following}
              privateAccount={settings.privateAccount}
              allowComments={settings.allowComments}
              onEditProfile={() => setEditProfileOpen(true)}
              onUploadPhoto={handleProfilePhotoFile}
              onCreatePost={() => openComposer("caption")}
              onOpenFollowing={() => setFollowingOpen(true)}
              onToggleFollow={toggleFollow}
              onOpenCreator={openCreator}
              onBlockCreator={blockCreator}
              onReportPost={setReportingPost}
              onSaveToNotes={savePostToNotes}
              onTagClick={(tag) => {
                setQuery(tag);
                setActive("Home");
              }}
              onLike={toggleLike}
              onSave={toggleSave}
              onUpdatePost={updatePost}
              onDeletePost={deletePost}
              onEditPost={(post) => {
                setEditingPost(post);
                setComposerFocus("caption");
                setComposer(true);
              }}
              onSubmitComment={submitCommentForPost}
              onToggleCommentLike={toggleCommentLike}
              onDeleteComment={deleteComment}
              onViewImage={setLightboxPost}
              setToast={setToast}
            />
          ) : active === "Explore" ? (
            <ExploreSection
              posts={visiblePosts}
              selectedTag={exploreTag}
              onSelectTag={setExploreTag}
              onViewImage={setLightboxPost}
            />
          ) : (
            <>
              <div className="mobile-stories">
                <Stories
                  customStory={customStory}
                  onOpenStory={setActiveStory}
                  onUploadStory={handleUploadStory}
                />
              </div>
              {feedError && (
                <div className="feed-banner" role="alert">
                  <span>{feedError}</span>
                  <button type="button" onClick={loadFeed}>
                    <RefreshCw size={14} /> Retry
                  </button>
                </div>
              )}
              {active === "Saved" ? (
                <div className="saved-header">
                  <div>
                    <span className="eyebrow">COLLECTION</span>
                    <h2>Saved Moments</h2>
                  </div>
                  <button
                    type="button"
                    className="profile-btn secondary"
                    onClick={() => setActive("Home")}
                  >
                    Browse feed
                  </button>
                </div>
              ) : (
                <>
                  <QuickComposer onOpen={openComposer} profile={profile} />
                  {!onboardingDismissed && interests.length < 3 && !query.trim() && (
                    <section className="onboarding-interests" aria-label="Personalize interests">
                      <div className="onboarding-head">
                        <span>
                          <Sparkles size={14} /> Tailor your <b>For You</b> feed
                        </span>
                        <button
                          type="button"
                          onClick={() => setOnboardingDismissed(true)}
                          aria-label="Dismiss topic picker"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      <div className="onboarding-chips">
                        {INTEREST_TOPICS.map((topic) => (
                          <button
                            key={topic}
                            type="button"
                            className={interests.includes(topic) ? "selected" : ""}
                            onClick={() => toggleInterest(topic)}
                          >
                            #{topic}
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                  {query.trim() && (searchCreators.length > 0 || searchTags.length > 0) && (
                    <section className="search-discovery" aria-label="Matching people and tags">
                      {searchCreators.length > 0 && (
                        <div className="search-creators-row">
                          {searchCreators.map((person) => (
                            <div key={person.handle} className="search-creator-pill">
                              <button
                                type="button"
                                className="search-creator-open"
                                onClick={() => openCreator(person)}
                              >
                                <img src={person.avatar} alt="" />
                                <span>
                                  <b>{person.name}</b>
                                  <small>{person.handle}</small>
                                </span>
                              </button>
                              <button
                                type="button"
                                className={
                                  following.includes(person.handle)
                                    ? "post-follow-btn active"
                                    : "post-follow-btn"
                                }
                                onClick={() => toggleFollow(person.handle, person.name)}
                              >
                                {following.includes(person.handle) ? "Following" : "Follow"}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      {searchTags.length > 0 && (
                        <div className="tag-row search-tags-strip">
                          {searchTags.map((tag) => (
                            <button key={tag} type="button" onClick={() => setQuery(tag)}>
                              #{tag}
                            </button>
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                  <div className="feed-tabs">
                    {["For You", "Following", "Trending"].map((tabName) => (
                      <button
                        key={tabName}
                        type="button"
                        className={feedTab === tabName ? "selected" : ""}
                        onClick={() => setFeedTab(tabName)}
                      >
                        {tabName}
                      </button>
                    ))}
                    <button
                      type="button"
                      className={gridView ? "grid-button active" : "grid-button"}
                      onClick={() => setGridView((v) => !v)}
                      aria-label={gridView ? "Switch to feed list view" : "Switch to grid view"}
                      aria-pressed={gridView}
                      title={gridView ? "List view" : "Grid view"}
                    >
                      <span>▦</span>
                    </button>
                  </div>
                </>
              )}
              {feedLoading && posts.length === 0 ? (
                <div className="feed-skeleton" aria-busy="true" aria-label="Loading feed">
                  <div className="skeleton-card" />
                  <div className="skeleton-card" />
                </div>
              ) : feedPosts.length ? (
                gridView && active !== "Saved" ? (
                  <div className="feed-grid">
                    {feedPosts.map((post) => (
                      <button
                        key={post.id}
                        type="button"
                        className="feed-grid-tile"
                        onClick={() => setLightboxPost(post)}
                        aria-label={`Open ${post.caption || "post"}`}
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
                            alt={post.caption || "Post"}
                            style={{ filter: getFilterCss(post.filter) }}
                          />
                        )}
                        <div className="feed-grid-overlay">
                          <span>♥ {fmt(post.likes)}</span>
                          <span>💬 {fmt(post.comments)}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  feedPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      profile={profile}
                      session={session}
                      following={following}
                      onToggleFollow={toggleFollow}
                      onBlockCreator={blockCreator}
                      onReportPost={setReportingPost}
                      onSaveToNotes={savePostToNotes}
                      showReason={feedTab === "For You"}
                      onLike={() => toggleLike(post)}
                      onSave={() => toggleSave(post)}
                      onUpdate={updatePost}
                      onDelete={deletePost}
                      onEditPost={(item) => {
                        setEditingPost(item);
                        setComposerFocus("caption");
                        setComposer(true);
                      }}
                      onOpenCreator={openCreator}
                      onSubmitComment={submitCommentForPost}
                      onToggleCommentLike={toggleCommentLike}
                      onDeleteComment={deleteComment}
                      onTagClick={(tag) => setQuery(tag)}
                      onViewImage={setLightboxPost}
                      allowComments={settings.allowComments}
                      setToast={setToast}
                    />
                  ))
                )
              ) : active === "Saved" ? (
                <div className="empty-search">
                  <Bookmark size={35} />
                  <h2>No saved moments yet</h2>
                  <p>Tap Save on any post in the feed to build your collection.</p>
                </div>
              ) : feedTab === "Following" ? (
                <div className="empty-search">
                  <Users size={35} />
                  <h2>No posts from followed creators</h2>
                  <p>Follow creators in People You May Know or switch to For You.</p>
                </div>
              ) : (
                <EmptySearch query={query} />
              )}
            </>
          )}
        </main>
        <aside className="rightbar">
          <ProfileCard
            profile={profile}
            posts={posts}
            session={session}
            followingCount={following.length}
            onEditProfile={() => setEditProfileOpen(true)}
            onUploadPhoto={handleProfilePhotoFile}
            onOpenProfile={() => setActive("Profile")}
            onOpenFollowing={() => setFollowingOpen(true)}
            onViewImage={setLightboxPost}
          />
          {!settings.hideSuggestions && (
            <SuggestionList
              creators={creators}
              following={following}
              onToggleFollow={toggleFollow}
              onOpenCreator={openCreator}
            />
          )}
          {!settings.hideTrending && (
            <Trending
              posts={posts}
              setQuery={(tag) => {
                setQuery(tag);
                if (active === "Profile" || active === "Notes") setActive("Home");
              }}
            />
          )}
        </aside>
      </div>
      <MobileNav active={active} setActive={setActive} onCreate={() => openComposer("caption")} />
      {composer && (
        <CreatePost
          onClose={() => {
            setComposer(false);
            setEditingPost(null);
            setComposerDraft(null);
          }}
          onPublish={(created) => {
            setComposerDraft(null);
            addPost(created);
          }}
          onSaveEdit={saveEditedPost}
          editingPost={editingPost}
          initialDraft={composerDraft}
          initialFocus={composerFocus}
          profile={profile}
          defaultVisibility={settings.defaultVisibility}
          session={session}
          canInteract={canInteract}
          onRequireAuth={() => setAuthOpen(true)}
          setToast={setToast}
        />
      )}
      {reportingPost && (
        <ReportModal
          post={reportingPost}
          onSubmit={submitReport}
          onClose={() => setReportingPost(null)}
        />
      )}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onUpdate={updateSetting}
          theme={theme}
          onSetTheme={setTheme}
          profile={profile}
          session={session}
          guestMode={guestMode}
          notesCount={notes.length}
          guestPostsCount={readGuestPosts().length}
          blockedCount={blockedHandles.length}
          onOpenEditProfile={() => {
            setSettingsOpen(false);
            setEditProfileOpen(true);
          }}
          onOpenAuth={() => {
            setSettingsOpen(false);
            setAuthOpen(true);
          }}
          onSignOut={handleSignOut}
          onClearGuestPosts={clearGuestPosts}
          onClearNotes={clearAllNotes}
          onClearBlocked={() => {
            setBlockedHandles([]);
            setToast("Unblocked all creators");
          }}
          onReset={resetPreferences}
          setToast={setToast}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {editProfileOpen && (
        <EditProfileModal
          profile={profile}
          onClose={() => setEditProfileOpen(false)}
          onSave={async (nextProfile) => {
            await updateProfileFields(nextProfile);
            setEditProfileOpen(false);
            pushNotification("profile", "Updated your profile details");
            setToast("Profile updated ✨");
          }}
        />
      )}
      {followingOpen && (
        <FollowingModal
          following={following}
          creators={creators}
          onToggleFollow={toggleFollow}
          onOpenCreator={openCreator}
          onClose={() => setFollowingOpen(false)}
        />
      )}
      {mobileMenu && (
        <MobileSidebarDrawer onClose={() => setMobileMenu(false)}>
          <SidebarContent
            active={active}
            setActive={setActive}
            notesCount={notes.length}
            savedCount={savedCount}
            unreadMessages={unreadMessages}
            theme={theme}
            onToggleTheme={toggleTheme}
            settingsOpen={settingsOpen}
            onOpenCreate={() => openComposer("caption")}
            onOpenMessages={() => {
              setChatTarget(null);
              setMessages(true);
            }}
            onOpenNotifications={() => setNotifications(true)}
            onOpenSettings={() => setSettingsOpen(true)}
            onNavigate={() => setMobileMenu(false)}
          />
        </MobileSidebarDrawer>
      )}
      {messages && (
        <MessageDrawer
          initialRecipient={chatTarget}
          posts={posts}
          profile={profile}
          session={session}
          onChatsChange={handleChatsChange}
          onClose={() => {
            setMessages(false);
            setChatTarget(null);
          }}
        />
      )}
      {authOpen && (
        <AuthModal onClose={closeAuth} onSkip={skipAuth} setToast={setToast} />
      )}
      {activeStory && (
        <StoryModal
          story={activeStory}
          customStory={customStory}
          onClose={() => setActiveStory(null)}
          onSelectStory={setActiveStory}
          onDeleteStory={() => {
            setCustomStory(null);
            setToast("Story deleted");
          }}
        />
      )}
      {creatorProfile && (
        <CreatorModal
          creator={creatorProfile}
          posts={posts}
          following={following}
          onToggleFollow={toggleFollow}
          onMessage={openMessageWith}
          onViewImage={setLightboxPost}
          onClose={() => setCreatorProfile(null)}
        />
      )}
      {lightboxPost && (
        <ImageModal
          post={lightboxPost}
          posts={posts}
          onSelectPost={setLightboxPost}
          onLike={toggleLike}
          onSave={toggleSave}
          onComment={submitCommentForPost}
          allowComments={settings.allowComments}
          setToast={setToast}
          onClose={() => setLightboxPost(null)}
        />
      )}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
    </div>
  );
}

function Stories({ customStory, onOpenStory, onUploadStory }) {
  const fileRef = useRef(null);
  return (
    <div className="stories">
      {stories.map(([name, url]) => {
        const isSelf = !url;
        const previewUrl = isSelf ? customStory?.url : url;
        return (
          <button
            type="button"
            className="story"
            key={name}
            onClick={() => {
              if (isSelf && !customStory) {
                fileRef.current?.click();
              } else {
                onOpenStory({
                  name,
                  avatar: previewUrl,
                  url: isSelf ? previewUrl : storyPhotos[name] || url,
                });
              }
            }}
          >
            <div className={previewUrl ? "story-ring" : "story-add"}>
              {previewUrl ? <img src={previewUrl} alt={name} /> : <Plus />}
            </div>
            <span>{name}</span>
          </button>
        );
      })}
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        hidden
        onChange={(e) => {
          onUploadStory(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function ExploreSection({ posts, selectedTag, onSelectTag, onViewImage }) {
  const tags = useMemo(() => {
    const counts = new Map();
    for (const post of posts) {
      for (const tag of post.tags || []) {
        const clean = String(tag).trim();
        if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
      }
    }
    const derived = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag)
      .slice(0, 10);
    return ["All", ...(derived.length ? derived : ["Travel", "Nature", "Mountains", "Lake", "Sunset"])];
  }, [posts]);

  const filtered = useMemo(() => {
    if (selectedTag === "All") return posts;
    return posts.filter((post) =>
      post.tags?.some((tag) => tag.toLowerCase() === selectedTag.toLowerCase()),
    );
  }, [posts, selectedTag]);

  return (
    <section className="explore-section" aria-label="Explore Moments">
      <div className="saved-header">
        <div>
          <span className="eyebrow">DISCOVER</span>
          <h2>Explore Moments</h2>
        </div>
        <span className="notes-total">{filtered.length} photos</span>
      </div>
      <div className="explore-tags">
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            className={selectedTag === tag ? "selected" : ""}
            onClick={() => onSelectTag(tag)}
          >
            {tag === "All" ? "All" : `#${tag}`}
          </button>
        ))}
      </div>
      {filtered.length ? (
        <div className="feed-grid">
          {filtered.map((post) => (
            <button
              key={post.id}
              type="button"
              className="feed-grid-tile"
              onClick={() => onViewImage(post)}
              aria-label={`Explore ${post.caption || "photo"}`}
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
                  alt={post.caption || "Explore visual"}
                  style={{ filter: getFilterCss(post.filter) }}
                  onError={(e) => {
                    e.currentTarget.style.opacity = "0.25";
                  }}
                />
              )}
              <div className="feed-grid-overlay">
                <span>♥ {fmt(post.likes)}</span>
                <span>💬 {fmt(post.comments)}</span>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="empty-search">
          <Compass size={35} />
          <h2>No moments in #{selectedTag}</h2>
          <p>Try another tag or create a post with #{selectedTag}.</p>
        </div>
      )}
    </section>
  );
}

function QuickComposer({ onOpen, profile }) {
  const firstName = (profile?.name || "Akash").split(" ")[0];
  return (
    <section className="quick-composer">
      <img src={profile?.avatar || currentUser.avatar} alt="You" />
      <button type="button" className="composer-placeholder" onClick={() => onOpen("caption")}>
        What’s on your mind, {firstName}?
      </button>
      <div className="compose-types">
        <button type="button" onClick={() => onOpen("file")}>
          <Image />
          Photo
        </button>
        <button type="button" onClick={() => onOpen("video")}>
          <Video />
          Video
        </button>
        <button type="button" onClick={() => onOpen("caption")}>
          <Sparkles />
          AI / Mood
        </button>
        <button type="button" onClick={() => onOpen("location")}>
          <MapPin />
          Location
        </button>
        <button type="button" className="post-now" onClick={() => onOpen("caption")}>
          Post <Send size={16} />
        </button>
      </div>
    </section>
  );
}

function PostCard({
  post,
  profile,
  session,
  following = [],
  allowComments = true,
  showReason = false,
  onLike,
  onSave,
  onDelete,
  onEditPost,
  onOpenCreator,
  onToggleFollow,
  onBlockCreator,
  onReportPost,
  onSaveToNotes,
  onSubmitComment,
  onToggleCommentLike,
  onDeleteComment,
  onTagClick,
  onViewImage,
  setToast,
}) {
  const [comment, setComment] = useState("");
  const [replyTarget, setReplyTarget] = useState(null);
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAllComments, setShowAllComments] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);
  const commentInputRef = useRef(null);
  const menuWrapRef = useRef(null);
  const comments = post.commentList || [];
  const visibleComments = showAllComments ? comments : comments.slice(0, 2);

  const isOwn = isOwnAuthor(post.author, profile, session);
  const isFollowingAuthor = Boolean(post.author?.handle && following.includes(post.author.handle));

  useEffect(() => {
    setImgBroken(false);
  }, [post.image]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const onEsc = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onEsc);
    };
  }, [menuOpen]);

  const publishComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSending(true);
    const ok = await onSubmitComment(post, comment, replyTarget?.id || null);
    if (ok) {
      setComment("");
      setReplyTarget(null);
      setShowAllComments(true);
    }
    setSending(false);
  };

  const sharePostLink = async () => {
    const url = `${location.origin}${location.pathname}?post=${encodeURIComponent(post.id)}`;
    const copied = await copyTextToClipboard(url);
    setToast(copied ? "Post link copied to clipboard" : "Clipboard permission unavailable");
  };

  const ownsComment = (item) =>
    item.authorId === "akash" ||
    (session?.user?.id && item.authorId === session.user.id) ||
    item.name === profile?.name;

  return (
    <article className="post-card">
      <div className="post-head">
        <button
          type="button"
          className="post-author-trigger"
          onClick={() => onOpenCreator?.(post.author)}
        >
          <img src={post.author.avatar || currentUser.avatar} alt="" />
          <div>
            <strong>{post.author.name}</strong>
            <div className="post-meta">
              {post.createdAt} <span>•</span> <MapPin size={13} />
              {post.location || post.visibility || "Public"}
            </div>
          </div>
        </button>
        <div className="post-head-right">
          {!isOwn && post.author?.handle && onToggleFollow && (
            <button
              type="button"
              className={isFollowingAuthor ? "post-follow-btn active" : "post-follow-btn"}
              onClick={() => onToggleFollow(post.author.handle, post.author.name)}
            >
              {isFollowingAuthor ? "Following" : "Follow"}
            </button>
          )}
          <div className="post-more-wrap" ref={menuWrapRef}>
            <button
              type="button"
              className="more"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Post options"
              aria-expanded={menuOpen}
            >
              <MoreHorizontal />
            </button>
            {menuOpen && (
              <div className="post-menu" role="menu">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onViewImage(post);
                  }}
                >
                  View full image
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSave();
                  }}
                >
                  {post.isSaved ? "Remove from saved" : "Save post"}
                </button>
                {onSaveToNotes && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSaveToNotes(post);
                    }}
                  >
                    Save idea to Notes
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    sharePostLink();
                  }}
                >
                  Copy link
                </button>
                {!isOwn && onBlockCreator && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onReportPost ? onReportPost(post) : setToast("Post reported");
                      }}
                    >
                      Report post
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => {
                        setMenuOpen(false);
                        onBlockCreator(post.author);
                      }}
                    >
                      Block {post.author.name}
                    </button>
                  </>
                )}
                {isOwn && onEditPost && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onEditPost(post);
                    }}
                  >
                    Edit post
                  </button>
                )}
                {isOwn && onDelete && (
                  <button
                    type="button"
                    className="danger"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(post.id);
                    }}
                  >
                    Delete post
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {showReason && post._reason && (
        <div className="post-reason-pill">
          <Sparkles size={12} /> {post._reason}
        </div>
      )}
      <p className="caption">{post.caption}</p>
      <div className="tag-row">
        {post.tags.map((tag) => (
          <button key={tag} type="button" onClick={() => onTagClick?.(tag)}>
            #{tag}
          </button>
        ))}
      </div>
      <div className="post-media">
        {imgBroken ? (
          <div className="image-fallback-box">
            <Image size={28} />
            <span>Media unavailable</span>
          </div>
        ) : isVideoMedia(post.image, post.mediaType) ? (
          <video
            className="post-image post-video"
            src={post.image}
            controls
            playsInline
            preload="metadata"
            onError={() => setImgBroken(true)}
          />
        ) : (
          <button
            type="button"
            className="post-image-trigger"
            onClick={() => onViewImage(post)}
            aria-label="View full image"
          >
            <img
              className="post-image"
              src={post.image}
              alt="Post visual"
              style={{ filter: getFilterCss(post.filter) }}
              onError={() => setImgBroken(true)}
            />
          </button>
        )}
      </div>
      <div className="post-actions">
        <button type="button" className={post.isLiked ? "liked" : ""} onClick={onLike}>
          <Heart fill={post.isLiked ? "currentColor" : "none"} />
          <b>{fmt(post.likes)}</b>
        </button>
        <button type="button" onClick={() => commentInputRef.current?.focus()}>
          <MessageCircle />
          <b>{fmt(post.comments)}</b>
        </button>
        <button type="button" onClick={sharePostLink}>
          <Share2 />
          <span>Share</span>
        </button>
        <button type="button" className={post.isSaved ? "saved" : ""} onClick={onSave}>
          <Bookmark fill={post.isSaved ? "currentColor" : "none"} />
          <span>Save</span>
        </button>
      </div>
      <div className="comment-list">
        {comments.length > 2 && (
          <button
            type="button"
            className="view-comments-btn"
            onClick={() => setShowAllComments((v) => !v)}
          >
            {showAllComments ? "Show fewer comments" : `View all ${comments.length} comments`}
          </button>
        )}
        {visibleComments.map((item) => (
          <div key={item.id} className="comment-thread">
            <div className="comment">
              <img src={item.avatar || currentUser.avatar} alt="" />
              <div>
                <b>{item.name}</b>
                <span>{item.text}</span>
                <small>
                  {item.time} ·{" "}
                  <button
                    type="button"
                    className="comment-reply-btn"
                    onClick={() => {
                      setReplyTarget(item);
                      setComment(`@${item.name} `);
                      commentInputRef.current?.focus();
                    }}
                  >
                    Reply
                  </button>
                  {ownsComment(item) && onDeleteComment && (
                    <>
                      {" · "}
                      <button
                        type="button"
                        className="comment-reply-btn"
                        onClick={() => onDeleteComment(post, item.id)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </small>
              </div>
              <button
                type="button"
                className={item.isLiked ? "comment-like-btn liked" : "comment-like-btn"}
                onClick={() => onToggleCommentLike?.(post, item.id)}
                aria-label="Like comment"
              >
                <Heart size={15} fill={item.isLiked ? "currentColor" : "none"} />
                {item.likes > 0 && <span>{item.likes}</span>}
              </button>
            </div>
            {(item.replies || []).map((reply) => (
              <div className="comment comment-nested" key={reply.id}>
                <img src={reply.avatar || currentUser.avatar} alt="" />
                <div>
                  <b>{reply.name}</b>
                  <span>{reply.text}</span>
                  <small>
                    {reply.time}
                    {ownsComment(reply) && onDeleteComment && (
                      <>
                        {" · "}
                        <button
                          type="button"
                          className="comment-reply-btn"
                          onClick={() => onDeleteComment(post, reply.id)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </small>
                </div>
                <button
                  type="button"
                  className={reply.isLiked ? "comment-like-btn liked" : "comment-like-btn"}
                  onClick={() => onToggleCommentLike?.(post, reply.id)}
                  aria-label="Like reply"
                >
                  <Heart size={14} fill={reply.isLiked ? "currentColor" : "none"} />
                  {reply.likes > 0 && <span>{reply.likes}</span>}
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
      {allowComments ? (
        <form className="comment-input" onSubmit={publishComment}>
          <img src={profile?.avatar || currentUser.avatar} alt="" />
          <input
            ref={commentInputRef}
            id={`comment-${post.id}`}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              replyTarget ? `Replying to ${replyTarget.name}…` : "Add a comment..."
            }
          />
          {replyTarget && (
            <button
              type="button"
              className="reply-cancel-btn"
              onClick={() => {
                setReplyTarget(null);
                setComment("");
              }}
              aria-label="Cancel reply"
            >
              <X size={14} />
            </button>
          )}
          <button aria-label="Send comment" disabled={sending || !comment.trim()}>
            <Send size={18} />
          </button>
        </form>
      ) : (
        <p className="comments-disabled-note">Comments are turned off in Settings.</p>
      )}
    </article>
  );
}

function ProfileCard({
  profile,
  posts,
  session,
  followingCount = 0,
  onEditProfile,
  onUploadPhoto,
  onOpenProfile,
  onOpenFollowing,
  onViewImage,
}) {
  const avatarInput = useRef(null);
  const myPosts = posts.filter((post) => isOwnAuthor(post.author, profile, session));
  const previewMedia = myPosts.filter((post) => Boolean(post.image)).slice(0, 6);
  const myLikes = myPosts.reduce((sum, post) => sum + (post.likes || 0), 0);

  return (
    <section className="profile-card">
      <button
        type="button"
        className="cover cover-btn"
        style={{
          backgroundImage: `linear-gradient(125deg,#982aff22,#0b96ff11),${safeCssImageUrl(profile.cover)}`,
        }}
        onClick={onOpenProfile}
        aria-label="Open full profile"
      />
      <div className="profile-top">
        <button
          type="button"
          className="avatar-zoom-btn"
          onClick={() =>
            onViewImage({
              image: profile.avatar,
              caption: `${profile.name} (${profile.handle})`,
              author: { name: profile.name },
            })
          }
          aria-label="View profile photo"
        >
          <img src={profile.avatar} alt={profile.name} />
        </button>
        <button
          type="button"
          onClick={() => avatarInput.current?.click()}
          aria-label="Change profile photo"
          title="Change profile photo"
        >
          <Camera size={15} />
        </button>
        <input
          ref={avatarInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          hidden
          onChange={(e) => {
            onUploadPhoto(e.target.files?.[0], "avatar");
            e.target.value = "";
          }}
        />
      </div>
      <div className="profile-content">
        <div className="profile-name">
          <button type="button" className="profile-title-btn" onClick={onOpenProfile}>
            <h2>
              {profile.name} {profile.verified && <CheckCircle2 />}
            </h2>
          </button>
          <button type="button" onClick={onEditProfile}>
            Edit profile
          </button>
        </div>
        <p className="handle">{profile.handle}</p>
        <p className="bio" style={{ whiteSpace: "pre-line" }}>
          {profile.bio}
        </p>
        <div className="stats">
          <button type="button" className="stat-btn" onClick={onOpenProfile}>
            <b>{myPosts.length}</b>Posts
          </button>
          <button type="button" className="stat-btn" onClick={onOpenProfile}>
            <b>{fmt(myLikes)}</b>Likes
          </button>
          <button type="button" className="stat-btn" onClick={onOpenFollowing}>
            <b>{followingCount}</b>Following
          </button>
        </div>
        {previewMedia.length > 0 && (
          <div className="mini-gallery">
            {previewMedia.map((post, idx) => (
              <button
                key={post.id || `${post.image}-${idx}`}
                type="button"
                className="mini-gallery-tile"
                onClick={onOpenProfile}
                aria-label={`View post media ${idx + 1}`}
              >
                {isVideoMedia(post.image, post.mediaType) ? (
                  <video src={post.image} muted playsInline preload="metadata" />
                ) : (
                  <img src={post.image} alt="Gallery" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ProfileSection({
  profile,
  posts,
  session,
  following = [],
  privateAccount = false,
  allowComments = true,
  onEditProfile,
  onUploadPhoto,
  onCreatePost,
  onOpenFollowing,
  onToggleFollow,
  onOpenCreator,
  onBlockCreator,
  onReportPost,
  onSaveToNotes,
  onTagClick,
  onLike,
  onSave,
  onUpdatePost,
  onDeletePost,
  onEditPost,
  onSubmitComment,
  onToggleCommentLike,
  onDeleteComment,
  onViewImage,
  setToast,
}) {
  const [tab, setTab] = useState("Posts");
  const avatarInput = useRef(null);
  const coverInput = useRef(null);

  const myPosts = useMemo(
    () => posts.filter((post) => isOwnAuthor(post.author, profile, session)),
    [posts, profile, session],
  );
  const savedPosts = useMemo(() => posts.filter((post) => post.isSaved), [posts]);
  const likedPosts = useMemo(() => posts.filter((post) => post.isLiked), [posts]);
  const myPhotos = useMemo(() => myPosts.filter((post) => Boolean(post.image)), [myPosts]);
  const totalLikes = useMemo(
    () => myPosts.reduce((sum, post) => sum + (post.likes || 0), 0),
    [myPosts],
  );

  const activePosts =
    tab === "Saved" ? savedPosts : tab === "Likes" ? likedPosts : myPosts;

  return (
    <section className="profile-page" aria-label="User Profile">
      <div className="profile-hero">
        <div className="profile-hero-cover">
          <button
            type="button"
            className="cover-image-trigger"
            onClick={() =>
              onViewImage({
                image: profile.cover,
                caption: `${profile.name}'s cover photo`,
                author: { name: profile.name },
              })
            }
            aria-label="View cover photo"
          >
            <img src={profile.cover} alt="Profile cover" />
          </button>
          <button
            type="button"
            className="cover-upload-btn"
            onClick={() => coverInput.current?.click()}
          >
            <Camera size={15} /> Change cover
          </button>
          <input
            ref={coverInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={(e) => {
              onUploadPhoto(e.target.files?.[0], "cover");
              e.target.value = "";
            }}
          />
        </div>

        <div className="profile-hero-body">
          <div className="profile-hero-top">
            <div className="profile-avatar-wrap">
              <button
                type="button"
                className="avatar-zoom-btn"
                onClick={() =>
                  onViewImage({
                    image: profile.avatar,
                    caption: `${profile.name} (${profile.handle})`,
                    author: { name: profile.name },
                  })
                }
                aria-label="View profile photo"
              >
                <img src={profile.avatar} alt={profile.name} />
              </button>
              <button
                type="button"
                className="avatar-upload-btn"
                onClick={() => avatarInput.current?.click()}
                aria-label="Change profile photo"
                title="Change profile photo"
              >
                <Camera size={16} />
              </button>
              <input
                ref={avatarInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                hidden
                onChange={(e) => {
                  onUploadPhoto(e.target.files?.[0], "avatar");
                  e.target.value = "";
                }}
              />
            </div>

            <div className="profile-hero-actions">
              <button
                type="button"
                className="profile-btn secondary"
                onClick={() => avatarInput.current?.click()}
              >
                <Camera size={16} /> Change photo
              </button>
              <button
                type="button"
                className="profile-btn primary"
                onClick={onEditProfile}
              >
                <Pencil size={15} /> Edit profile
              </button>
              <button
                type="button"
                className="profile-btn secondary"
                onClick={onCreatePost}
              >
                <Plus size={16} /> New post
              </button>
              <button
                type="button"
                className="profile-btn icon"
                onClick={async () => {
                  const copied = await copyTextToClipboard(location.href);
                  setToast(copied ? "Profile link copied" : "Clipboard permission unavailable");
                }}
                aria-label="Share profile"
                title="Share profile"
              >
                <Share2 size={16} />
              </button>
            </div>
          </div>

          <div className="profile-hero-info">
            <h1>
              {profile.name} {profile.verified && <CheckCircle2 size={20} />}
              {privateAccount && <span className="private-pill">Private</span>}
            </h1>
            <p className="handle">{profile.handle}</p>
            {profile.bio && <p className="profile-hero-bio">{profile.bio}</p>}
            <div className="profile-meta-row">
              {profile.location && (
                <span>
                  <MapPin size={14} /> {profile.location}
                </span>
              )}
              {safeWebsiteUrl(profile.website) && (
                <a
                  href={safeWebsiteUrl(profile.website)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {profile.website}
                </a>
              )}
            </div>
          </div>

          <div className="profile-hero-stats">
            <div>
              <b>{myPosts.length}</b>
              <span>Posts</span>
            </div>
            <div>
              <b>{myPhotos.length}</b>
              <span>Photos</span>
            </div>
            <button type="button" className="hero-stat-btn" onClick={onOpenFollowing}>
              <b>{following.length}</b>
              <span>Following</span>
            </button>
            <div>
              <b>{fmt(totalLikes)}</b>
              <span>Likes</span>
            </div>
          </div>
        </div>
      </div>

      <div className="feed-tabs profile-tabs">
        {["Posts", "Photos", "Saved", "Likes"].map((item) => (
          <button
            key={item}
            type="button"
            className={tab === item ? "selected" : ""}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {tab === "Photos" ? (
        myPhotos.length ? (
          <div className="profile-photos-grid">
            {myPhotos.map((post) => (
              <button
                key={post.id}
                type="button"
                className="profile-photo-tile"
                onClick={() => onViewImage(post)}
                aria-label={`View photo: ${post.caption || "post"}`}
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
                    alt={post.caption || "Uploaded photo"}
                    style={{ filter: getFilterCss(post.filter) }}
                  />
                )}
              </button>
            ))}
          </div>
        ) : (
          <div className="empty-search">
            <Image size={35} />
            <h2>No photos yet</h2>
            <p>Share a post with an image to build your personal photo grid.</p>
          </div>
        )
      ) : activePosts.length ? (
        activePosts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            profile={profile}
            session={session}
            following={following}
            allowComments={allowComments}
            onToggleFollow={onToggleFollow}
            onOpenCreator={onOpenCreator}
            onBlockCreator={onBlockCreator}
            onReportPost={onReportPost}
            onSaveToNotes={onSaveToNotes}
            onTagClick={onTagClick}
            onLike={() => onLike(post)}
            onSave={() => onSave(post)}
            onUpdate={onUpdatePost}
            onDelete={onDeletePost}
            onEditPost={onEditPost}
            onSubmitComment={onSubmitComment}
            onToggleCommentLike={onToggleCommentLike}
            onDeleteComment={onDeleteComment}
            onViewImage={onViewImage}
            setToast={setToast}
          />
        ))
      ) : (
        <div className="empty-search">
          <User size={35} />
          <h2>No {tab.toLowerCase()} yet</h2>
          <p>
            {tab === "Saved"
              ? "Bookmark posts from the feed to find them here."
              : tab === "Likes"
                ? "Posts you like will show up here."
                : "Create your first post to see it on your profile."}
          </p>
        </div>
      )}
    </section>
  );
}

function SuggestionList({ creators = [], following, onToggleFollow, onOpenCreator }) {
  const [showAll, setShowAll] = useState(false);
  // Keep creators whose full name is distinct from already-seeded feed authors so list stays fresh.
  const curated = creators.filter((c) => c.handle !== "@nishakapoor");
  const list = showAll ? curated : curated.slice(0, 3);
  return (
    <section className="side-card">
      <div className="side-title">
        <h3>People You May Know</h3>
        {curated.length > 3 && (
          <button type="button" onClick={() => setShowAll((s) => !s)}>
            {showAll ? "Show less" : `See All (${curated.length})`}
          </button>
        )}
      </div>
      {list.map((person) => (
        <div className="suggestion" key={person.handle}>
          <button
            type="button"
            className="suggestion-person-btn"
            onClick={() => onOpenCreator(person)}
          >
            <img src={person.avatar} alt="" />
            <span>
              <b>{person.name}</b>
              <span>{person.bio}</span>
            </span>
          </button>
          <button type="button" onClick={() => onToggleFollow(person.handle, person.name)}>
            {following.includes(person.handle) ? "Following" : "Follow"}
          </button>
        </div>
      ))}
    </section>
  );
}

function Trending({ posts = [], setQuery }) {
  const topTags = useMemo(() => {
    const scores = new Map();
    for (const post of posts) {
      const weight = 1 + Math.round((post.likes || 0) / 500);
      for (const tag of post.tags || []) {
        const clean = String(tag).trim();
        if (clean) scores.set(clean, (scores.get(clean) || 0) + weight);
      }
    }
    const list = [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag)
      .slice(0, 8);
    return list.length ? list : ["Travel", "Nature", "Mountains", "Lake", "Sunset"];
  }, [posts]);

  return (
    <section className="side-card trending">
      <div className="side-title">
        <h3>Trending Tags</h3>
        <button type="button" onClick={() => setQuery("")}>
          Reset
        </button>
      </div>
      <div>
        {topTags.map((tag) => (
          <button key={tag} type="button" onClick={() => setQuery(tag)}>
            #{tag}
          </button>
        ))}
      </div>
    </section>
  );
}

function MobileNav({ active, setActive, onCreate }) {
  return (
    <nav className="mobile-nav">
      <button
        className={active === "Home" ? "active" : ""}
        onClick={() => setActive("Home")}
      >
        <Home />
        <span>Home</span>
      </button>
      <button
        className={active === "Explore" ? "active" : ""}
        onClick={() => setActive("Explore")}
      >
        <Compass />
        <span>Explore</span>
      </button>
      <button className="mobile-create" onClick={onCreate} aria-label="Create post">
        <Plus />
      </button>
      <button
        className={active === "Notes" ? "active" : ""}
        onClick={() => setActive("Notes")}
      >
        <StickyNote />
        <span>Notes</span>
      </button>
      <button
        className={active === "Profile" ? "active" : ""}
        onClick={() => setActive("Profile")}
      >
        <User />
        <span>Profile</span>
      </button>
    </nav>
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

function NotificationPanel({
  items,
  unread,
  onMarkRead,
  onMarkAllRead,
  onClearAll,
  onClose,
}) {
  const [tab, setTab] = useState("all");
  const visible = tab === "unread" ? items.filter((n) => n.unread) : items;

  const iconFor = (type) => {
    if (type === "like") return <Heart fill="currentColor" />;
    if (type === "follow") return <Users />;
    if (type === "save") return <Bookmark fill="currentColor" />;
    return <MessageCircle />;
  };

  return (
    <div className="notification-panel">
      <div className="side-title">
        <h3>Notifications</h3>
        <div className="notif-head-actions">
          {unread ? (
            <button type="button" onClick={onMarkAllRead}>
              Mark all read
            </button>
          ) : (
            <button type="button" onClick={onClose}>
              All caught up
            </button>
          )}
          {items.length > 0 && (
            <button type="button" onClick={onClearAll}>
              Clear
            </button>
          )}
        </div>
      </div>
      <div className="notif-tabs">
        <button
          type="button"
          className={tab === "all" ? "selected" : ""}
          onClick={() => setTab("all")}
        >
          All ({items.length})
        </button>
        <button
          type="button"
          className={tab === "unread" ? "selected" : ""}
          onClick={() => setTab("unread")}
        >
          Unread ({items.filter((i) => i.unread).length})
        </button>
      </div>
      {visible.length ? (
        <div className="notif-list">
          {visible.map((item) => (
            <button
              type="button"
              key={item.id}
              className={item.unread ? "notif-item unread" : "notif-item"}
              onClick={() => onMarkRead(item.id)}
            >
              {iconFor(item.type)}
              <span>
                {item.text}
                <time>{item.time}</time>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="notif-empty">No notifications here yet.</p>
      )}
    </div>
  );
}

function SidebarContent({
  active,
  setActive,
  notesCount,
  savedCount = 0,
  unreadMessages = 0,
  theme,
  onToggleTheme,
  settingsOpen,
  onOpenCreate,
  onOpenMessages,
  onOpenNotifications,
  onOpenSettings,
  onNavigate,
  showPromo = false,
}) {
  return (
    <>
      <nav>
        {navItems.map(([Icon, name]) => (
          <button
            key={name}
            type="button"
            onClick={() => {
              setActive(name);
              if (name === "Messages") onOpenMessages();
              if (name === "Notifications") onOpenNotifications();
              onNavigate?.();
            }}
            className={active === name ? "nav-item active" : "nav-item"}
          >
            <Icon size={21} />
            <span>{name}</span>
            {name === "Messages" && unreadMessages > 0 && <b>{unreadMessages}</b>}
            {name === "Saved" && savedCount > 0 && (
              <b className="notes-badge">{savedCount}</b>
            )}
            {name === "Notes" && notesCount > 0 && (
              <b className="notes-badge">{notesCount}</b>
            )}
          </button>
        ))}
      </nav>
      <button
        type="button"
        className="create-button"
        onClick={() => {
          onNavigate?.();
          onOpenCreate();
        }}
      >
        <Plus size={21} /> Create Post
      </button>
      {showPromo && (
        <div className="sidebar-promo">
          <Image size={42} />
          <strong>Share your moments with the world</strong>
          <span>Beautiful stories start here.</span>
        </div>
      )}
      <div className="sidebar-footer">
        <button
          type="button"
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
          <span className={theme === "dark" ? "theme-pill on" : "theme-pill"} aria-hidden="true">
            <i />
          </span>
        </button>
        <button
          type="button"
          className={settingsOpen ? "settings-button active" : "settings-button"}
          onClick={() => {
            onNavigate?.();
            onOpenSettings();
          }}
        >
          <Settings size={18} /> Settings
        </button>
      </div>
    </>
  );
}

function MobileSidebarDrawer({ onClose, children }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="drawer-backdrop left"
      onMouseDown={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation menu"
    >
      <aside className="mobile-sidebar-drawer" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mobile-drawer-head">
          <Logo />
          <button
            type="button"
            className="close"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X />
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}

export default App;

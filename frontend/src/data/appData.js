export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
export const MAX_IMAGE_BYTES = 1024 * 1024;
export const MAX_VIDEO_BYTES = 2 * 1024 * 1024;
export const GUEST_POSTS_KEY = "pixora_guest_posts";
export const NOTES_KEY = "pixora_notes";
export const PROFILE_KEY = "pixora_profile";
export const SETTINGS_KEY = "pixora_settings";
export const FOLLOWING_KEY = "pixora_following";
export const CHATS_KEY = "pixora_chats";
export const STORY_KEY = "pixora_story";
export const DRAFTS_KEY = "pixora_drafts";
export const NOTIFICATIONS_KEY = "pixora_notifications";
export const ASK_AI_KEY = "pixora_ask_ai_history";
export const BLOCKED_KEY = "pixora_blocked";
export const REPORTED_KEY = "pixora_reported";
export const INTERESTS_KEY = "pixora_interests";
export const ONBOARDING_KEY = "pixora_onboarding_done";
export const THEME_KEY = "pixora_theme";

export function scopedStorageKey(baseKey, userId) {
  return userId ? `${baseKey}_${userId}` : baseKey;
}

export const PHOTO_FILTERS = [
  { id: "none", label: "Original", css: "none" },
  { id: "warm", label: "Warm", css: "sepia(0.24) saturate(1.28) brightness(1.03)" },
  { id: "bw", label: "B&W", css: "grayscale(1) contrast(1.12)" },
  { id: "vivid", label: "Vivid", css: "saturate(1.48) contrast(1.08)" },
  { id: "cool", label: "Cool", css: "hue-rotate(-14deg) saturate(1.12) brightness(1.02)" },
  { id: "vintage", label: "Vintage", css: "sepia(0.38) contrast(0.95) brightness(1.04)" },
];

export const getFilterCss = (filterId) =>
  PHOTO_FILTERS.find((item) => item.id === filterId)?.css || "none";

export const NOTE_COLORS = [
  { id: "default", label: "Default" },
  { id: "purple", label: "Lavender" },
  { id: "amber", label: "Sunset" },
  { id: "mint", label: "Mint" },
  { id: "sky", label: "Sky" },
];

export const defaultSettings = {
  compactFeed: false,
  hideSuggestions: false,
  hideTrending: false,
  defaultVisibility: "Public",
  privateAccount: false,
  allowComments: true,
  pushNotifications: true,
};

export const currentUser = {
  name: "Akash Kirar",
  handle: "@akashkirar",
  avatar:
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=85",
};

export const defaultProfile = {
  name: "Akash Kirar",
  handle: "@akashkirar",
  avatar: currentUser.avatar,
  cover:
    "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=85",
  bio: "B.Tech CSE | Developer | Photographer 📸\nSharing my journey, projects and moments. 💙",
  location: "Bengaluru, India",
  website: "",
  verified: true,
};

export const fallbackPosts = [
  {
    id: "peak-sunset",
    author: currentUser,
    location: "Bengaluru, India",
    createdAt: "2 hours ago",
    caption:
      "A peaceful evening in the mountains 🏔️ Nature always gives the best reset. 💙",
    image:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=90",
    filter: "none",
    tags: ["Travel", "Mountains", "Sunset", "Nature"],
    likes: 1842,
    comments: 2,
    isLiked: false,
    isSaved: false,
    commentList: [
      {
        id: "c1",
        name: "Priya Sharma",
        text: "Absolutely stunning! 😍",
        time: "1h ago",
        likes: 4,
        isLiked: false,
        avatar:
          "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80",
      },
      {
        id: "c2",
        name: "Rohit Verma",
        text: "The colors are just magical. Which place is this?",
        time: "55m ago",
        likes: 2,
        isLiked: false,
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
    filter: "none",
    tags: ["Travel", "Lake"],
    likes: 768,
    comments: 0,
    isLiked: false,
    isSaved: false,
    commentList: [],
  },
];

export const stories = [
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

export const storyPhotos = {
  Emma: "https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1000&q=85",
  Daniel: "https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1000&q=85",
  Sofia: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1000&q=85",
  Liam: "https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=1000&q=85",
};

export const suggestions = [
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
  [
    "Arjun Nair",
    "@arjunnair",
    "Photography & travel",
    "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=100&q=80",
  ],
  [
    "Kavya Joshi",
    "@kavyajoshi",
    "UI design & coffee",
    "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=100&q=80",
  ],
];

export const galleries = [
  "photo-1464822759023-fed622ff2c3b",
  "photo-1439853949127-fa647821eba0",
  "photo-1441974231531-c6227db76b6e",
  "photo-1470770841072-f978cf4d019e",
  "photo-1500534623283-312aade485b7",
  "photo-1472396961693-142e6e269027",
];

export const defaultChats = [
  {
    id: "priya",
    name: "Priya Sharma",
    avatar:
      "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80",
    messages: [
      { id: "m1", from: "them", text: "That looks amazing! 😍", time: "2m" },
    ],
  },
  {
    id: "rohit",
    name: "Rohit Verma",
    avatar:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80",
    messages: [
      { id: "m2", from: "them", text: "Are you visiting the trip?", time: "10m" },
    ],
  },
  {
    id: "neha",
    name: "Neha Singh",
    avatar:
      "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=100&q=80",
    messages: [
      { id: "m3", from: "them", text: "Sure, let’s plan it!", time: "1h" },
    ],
  },
];

export const defaultNotifications = [
  {
    id: "n1",
    type: "like",
    text: "Priya liked your mountain post",
    time: "2m",
    unread: true,
    postId: "peak-sunset",
  },
  {
    id: "n2",
    type: "follow",
    text: "Riya Singh started following you",
    time: "18m",
    unread: true,
  },
  {
    id: "n3",
    type: "comment",
    text: "Mohan commented on your photo",
    time: "1h",
    unread: true,
    postId: "peak-sunset",
  },
];

export const authHeaders = (session, json = false) => ({
  ...(json ? { "Content-Type": "application/json" } : {}),
  ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
});

export const readJsonStorage = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

export const writeJsonStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors.
  }
};

export const mergePosts = (primary, secondary) => {
  const seen = new Set(primary.map((post) => post.id));
  return [...primary, ...secondary.filter((post) => !seen.has(post.id))];
};

export const fmt = (number) =>
  number >= 1000
    ? `${(number / 1000).toFixed(number >= 10000 ? 0 : 1)}K`
    : number;

export const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });

export const compressImageFile = (file, maxBytes = MAX_IMAGE_BYTES, maxDim = 1600) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => resolve(reader.result);
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(reader.result);
        ctx.drawImage(img, 0, 0, width, height);
        for (const quality of [0.86, 0.72, 0.58, 0.42]) {
          const out = canvas.toDataURL("image/jpeg", quality);
          if (out.length * 0.75 <= maxBytes) return resolve(out);
        }
        resolve(canvas.toDataURL("image/jpeg", 0.35));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

export async function processImageFile(file) {
  if (!file) throw new Error("No file selected.");
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose an image file (JPG, PNG, WEBP or GIF).");
  }
  if (file.size <= MAX_IMAGE_BYTES) {
    return fileToDataUrl(file);
  }
  if (file.type === "image/gif") {
    throw new Error("GIF is too large. The maximum upload size is 1 MB.");
  }
  const compressed = await compressImageFile(file);
  if (compressed.length * 0.75 > MAX_IMAGE_BYTES) {
    throw new Error("Image is too large even after compression (max 1 MB).");
  }
  return compressed;
}

export function isVideoMedia(value = "", mediaType = "") {
  if (mediaType === "video") return true;
  const trimmed = String(value).trim();
  if (/^data:video\/(mp4|webm|ogg|quicktime);base64,/i.test(trimmed)) return true;
  return /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(trimmed);
}

export async function processMediaFile(file) {
  if (!file) throw new Error("No file selected.");
  if (file.type.startsWith("video/")) {
    const allowedVideos = ["video/mp4", "video/webm", "video/quicktime", "video/ogg"];
    if (!allowedVideos.includes(file.type)) {
      throw new Error("Choose a video file (MP4, WEBM, MOV or OGG).");
    }
    if (file.size > MAX_VIDEO_BYTES) {
      throw new Error("Video is too large. The maximum video upload size is 2 MB.");
    }
    const url = await fileToDataUrl(file);
    return { url, mediaType: "video" };
  }
  const url = await processImageFile(file);
  return { url, mediaType: "image" };
}

export function safeWebsiteUrl(value) {
  if (!value) return null;
  const trimmed = String(value).trim();
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function safeImageUrl(value) {
  if (!value) return "";
  const trimmed = String(value).trim();
  if (!trimmed) return "";
  if (/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.href;
    }
    return "";
  } catch {
    return "";
  }
}

export function safeMediaUrl(value) {
  if (!value) return "";
  const trimmed = String(value).trim();
  if (!trimmed) return "";
  if (
    /^data:(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|ogg|quicktime));base64,[A-Za-z0-9+/=\s]+$/i.test(
      trimmed,
    )
  ) {
    return trimmed;
  }
  return safeImageUrl(trimmed);
}

export function safeCssImageUrl(value, fallback = "") {
  const safe = safeImageUrl(value) || fallback;
  if (!safe) return "none";
  return `url("${safe.replace(/["\\()\r\n]/g, "")}")`;
}

export function isOwnAuthor(author, profile, session) {
  if (!author) return false;
  if (session?.user?.id) {
    if (author.id && author.id === session.user.id) return true;
    if (author.handle && profile?.handle && author.handle === profile.handle) return true;
    return false;
  }
  return (
    author.id === "akash" ||
    author.handle === profile?.handle ||
    author.handle === currentUser.handle ||
    author.name === profile?.name
  );
}

export async function copyTextToClipboard(text) {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function collectCreators(posts = [], ownHandle = currentUser.handle) {
  const map = new Map();
  for (const [name, handle, bio, avatar] of suggestions) {
    if (handle !== ownHandle) {
      map.set(handle, { name, handle, bio, avatar });
    }
  }
  for (const post of posts) {
    const a = post.author;
    if (!a?.handle || a.handle === ownHandle || a.id === "akash") continue;
    if (!map.has(a.handle)) {
      map.set(a.handle, {
        name: a.name || "Creator",
        handle: a.handle,
        bio: post.location ? `From ${post.location}` : "Creator on Limit",
        avatar: a.avatar || currentUser.avatar,
      });
    }
  }
  return [...map.values()];
}

export const parseTags = (value) =>
  value
    .split(",")
    .map((tag) => tag.trim().replace(/^#/, ""))
    .filter(Boolean)
    .slice(0, 12);

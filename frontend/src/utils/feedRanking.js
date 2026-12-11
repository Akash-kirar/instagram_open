export const INTEREST_TOPICS = [
  "Travel",
  "Photography",
  "Nature",
  "Mountains",
  "Sunset",
  "Lake",
  "Design",
  "Coding",
];

export function buildTagAffinity(posts = [], interests = []) {
  const affinity = new Map();
  for (const tag of interests) {
    const key = String(tag).trim().toLowerCase();
    if (key) affinity.set(key, (affinity.get(key) || 0) + 18);
  }
  for (const post of posts) {
    if (!post.isLiked && !post.isSaved) continue;
    const weight = (post.isLiked ? 8 : 0) + (post.isSaved ? 12 : 0);
    for (const tag of post.tags || []) {
      const key = String(tag).trim().toLowerCase();
      if (key) affinity.set(key, (affinity.get(key) || 0) + weight);
    }
  }
  return affinity;
}

export function scoreForYouPost(post, { following = [], affinity = new Map(), isOwn = false } = {}) {
  let score = 0;
  const reasons = [];

  if (post.createdAt === "Just now") {
    score += 45;
  }

  if (isOwn) {
    score += 12;
  } else if (post.author?.handle && following.includes(post.author.handle)) {
    score += 32;
    reasons.push("Following");
  }

  let bestTag = "";
  let bestTagWeight = 0;
  for (const tag of post.tags || []) {
    const weight = affinity.get(String(tag).trim().toLowerCase()) || 0;
    if (weight > 0) {
      score += weight;
      if (weight > bestTagWeight) {
        bestTagWeight = weight;
        bestTag = tag;
      }
    }
  }
  if (bestTag) {
    reasons.push(`Matches #${bestTag}`);
  }

  const engagement = Math.log10((post.likes || 0) + 1) * 5 + Math.min(10, (post.comments || 0) * 0.15);
  score += engagement;

  return { score, reason: reasons[0] || "" };
}

export function rankForYouPosts(posts = [], { following = [], interests = [], ownsPost } = {}) {
  const affinity = buildTagAffinity(posts, interests);
  const hasPersonalSignals = affinity.size > 0 || following.length > 0;
  if (!hasPersonalSignals) {
    return posts.map((post) => ({ ...post, _reason: "" }));
  }

  return posts
    .map((post, index) => {
      const isOwn = typeof ownsPost === "function" ? ownsPost(post.author) : false;
      const { score, reason } = scoreForYouPost(post, { following, affinity, isOwn });
      return { post, index, score, reason };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ post, reason }) => ({ ...post, _reason: reason }));
}

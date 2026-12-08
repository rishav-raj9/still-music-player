const STORAGE_KEY = "instagram-clone-state-v3";
const DEFAULT_PROFILE = {
  displayName: "Emily Carter",
  bio: "Collecting little moments ✨",
  website: "",
  avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=85"
};
const toast = document.getElementById("toast");
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2400);
}

function readImageAsJpeg(file, maxDimension, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Couldn't read that image. Try another file."));
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Couldn't read that image. Try another file."));
        return;
      }
      const image = new Image();
      image.onerror = () => reject(new Error("Couldn't open that image. Try another file."));
      image.onload = () => {
        try {
          const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          const context = canvas.getContext("2d");
          if (!context) {
            reject(new Error("Image editing isn't available in this browser."));
            return;
          }
          context.fillStyle = "#fff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch (error) {
          reject(new Error(`Couldn't process that image: ${error.message}`));
        }
      };
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const seededPosts = [
  {
    id: "amalfi-sunset",
    username: "mika.chen",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=85",
    location: "Amalfi Coast, Italy",
    image: "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1000&q=88",
    likes: 2847,
    commentCount: 48,
    caption: "That in-between hour when the whole coast turns gold.",
    comments: [{ username: "noahfilms", text: "This light is unreal ✨" }],
    time: "18 minutes ago"
  },
  {
    id: "copenhagen-studio",
    username: "studio.moon",
    avatar: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=160&q=85",
    location: "Copenhagen, Denmark",
    image: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1000&q=88",
    likes: 1923,
    commentCount: 32,
    caption: "Quiet corners, soft mornings, and a fresh sketchbook.",
    comments: [{ username: "maya.arts", text: "Want to work here every day." }],
    time: "2 hours ago"
  },
  {
    id: "lofoten-road",
    username: "ontheroad",
    avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=160&q=85",
    location: "Lofoten, Norway",
    image: "https://images.unsplash.com/photo-1520769669658-f07657f5a307?auto=format&fit=crop&w=1000&q=88",
    likes: 4106,
    commentCount: 87,
    caption: "Long road north. Worth every mile.",
    comments: [{ username: "alex.travel", text: "Adding this to the list!" }],
    time: "5 hours ago"
  },
  {
    id: "sophia-lisbon",
    username: "sophiab",
    avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&q=85",
    location: "Lisbon, Portugal",
    image: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=88",
    likes: 3251,
    commentCount: 19,
    caption: "Saving this morning forever.",
    comments: [{ username: "mika.chen", text: "The colors!!" }],
    time: "Yesterday"
  },
  {
    id: "noah-joshua-tree",
    username: "noahfilms",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=85",
    location: "Joshua Tree, California",
    image: "https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1000&q=88",
    likes: 5179,
    commentCount: 63,
    caption: "A few frames from a very quiet weekend.",
    comments: [{ username: "ontheroad", text: "Need to get back out there." }],
    time: "Yesterday"
  },
  {
    id: "luna-home",
    username: "luna.design",
    avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=160&q=85",
    location: "At home",
    image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=88",
    likes: 1482,
    commentCount: 12,
    caption: "A soft little update to my favorite corner.",
    comments: [{ username: "maya.arts", text: "Dreamy!" }],
    time: "2 days ago"
  }
];

const suggestedAccounts = [
  { username: "luna.design", name: "Luna", avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=160&q=85" },
  { username: "alex.travel", name: "Alex", avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=85" },
  { username: "daniel.k", name: "Daniel", avatar: "https://images.unsplash.com/photo-1527980965255-d3b416303d12?auto=format&fit=crop&w=160&q=85" },
  { username: "maya.arts", name: "Maya", avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=160&q=85" }
];

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      posts: Array.isArray(saved.posts) ? saved.posts : seededPosts,
      liked: Array.isArray(saved.liked) ? saved.liked : [],
      saved: Array.isArray(saved.saved) ? saved.saved : [],
      following: Array.isArray(saved.following) ? saved.following : ["mika.chen", "studio.moon", "ontheroad", "noahfilms", "sophiab"],
      feed: saved.feed === "following" ? "following" : "for-you",
      conversations: saved.conversations && typeof saved.conversations === "object" && !Array.isArray(saved.conversations) ? saved.conversations : {},
      profile: {
        displayName: typeof saved.profile?.displayName === "string" ? saved.profile.displayName.slice(0, 40) : DEFAULT_PROFILE.displayName,
        bio: typeof saved.profile?.bio === "string" ? saved.profile.bio.slice(0, 150) : DEFAULT_PROFILE.bio,
        website: typeof saved.profile?.website === "string" && /^https?:\/\/\S+$/i.test(saved.profile.website) ? saved.profile.website.slice(0, 200) : "",
        avatar: typeof saved.profile?.avatar === "string" && saved.profile.avatar.startsWith("data:image/jpeg;base64,") ? saved.profile.avatar : DEFAULT_PROFILE.avatar
      }
    };
  } catch (error) {
    console.error("Could not load saved Instagram clone data.", error);
    return { posts: seededPosts, liked: [], saved: [], following: ["mika.chen", "studio.moon", "ontheroad", "noahfilms", "sophiab"], feed: "for-you", conversations: {}, profile: { ...DEFAULT_PROFILE } };
  }
}

const state = loadState();
const posts = state.posts;
const likedPosts = new Set(state.liked);
const savedPosts = new Set(state.saved);
const following = new Set(state.following);
let activeProfileTab = "posts";
let selectedProfile = "emily.carter";
const viewNames = new Set(["home", "explore", "reels", "profile"]);
const overlayNames = new Set(["search", "create", "edit-profile", "notifications", "messages", "story", "more", "post-options"]);
const hashParts = location.hash.slice(1).split("/");
const initialOverlayNames = new Set(["search", "create", "notifications", "messages"]);
const initialRoute = hashParts[0] === "post" && hashParts[1]
  ? { instagramView: "home", instagramOverlay: null, instagramPostId: hashParts[1] }
  : {
      instagramView: viewNames.has(hashParts[0]) ? hashParts[0] : "home",
      instagramOverlay: initialOverlayNames.has(hashParts[0]) ? hashParts[0] : null,
      instagramThread: hashParts[0] === "messages" && hashParts[1] === "thread"
    };
let currentView = initialRoute.instagramView;
let currentOverlay = null;
let currentThread = false;
let selectedPostForMenu = null;
history.replaceState(initialRoute, "", location.hash && (viewNames.has(hashParts[0]) || initialOverlayNames.has(hashParts[0]) || (hashParts[0] === "post" && hashParts[1])) ? location.hash : `#${currentView}`);

function persistState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      posts,
      liked: [...likedPosts],
      saved: [...savedPosts],
      following: [...following],
      feed: state.feed,
      conversations: state.conversations,
      profile: state.profile
    }));
    return true;
  } catch (error) {
    console.error("Could not save Instagram clone data.", error);
    showToast("Changes couldn't be saved in this browser.");
    return false;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

const icons = {
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg>',
  comment: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.5 9.7 9.7 0 0 1-4-.9L3 21l1.7-4.7A8.2 8.2 0 0 1 3 11.5 8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5Z"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7.2 20-4.3-8.5L2 9.2Z"/><path d="m10.5 13.5 4-4"/></svg>',
  save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18l-7-5-7 5Z"/></svg>',
  more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>'
};

const feed = document.getElementById("feed");

function formatLikes(value) {
  return new Intl.NumberFormat("en-US").format(value);
}

function renderPosts() {
  const visiblePosts = state.feed === "following"
    ? posts.filter(post => following.has(post.username) || post.username === "emily.carter")
    : posts;
  feed.innerHTML = visiblePosts.length ? visiblePosts.map(post => {
    const isLiked = likedPosts.has(post.id);
    const isSaved = savedPosts.has(post.id);
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const avatar = post.username === "emily.carter" ? state.profile.avatar : post.avatar;
    return `
      <article class="post" data-post="${escapeHtml(post.id)}">
        <header class="post-header">
          <img class="post-avatar" src="${escapeHtml(avatar)}" alt="${escapeHtml(post.username)}">
          <div class="post-user"><button class="profile-link" type="button" data-profile="${escapeHtml(post.username)}">${escapeHtml(post.username)}</button><span>${escapeHtml(post.location || "Shared a post")}</span></div>
          <button class="post-more" type="button" aria-label="More options" data-action="more">${icons.more}</button>
        </header>
        <div class="post-media" data-action="double-like">
          <img src="${escapeHtml(post.image)}" alt="Post by ${escapeHtml(post.username)}" draggable="false">
          <div class="double-tap-heart">${icons.heart}</div>
        </div>
        <div class="post-actions">
          <button class="icon-button like${isLiked ? " liked" : ""}" type="button" aria-label="${isLiked ? "Unlike" : "Like"}" aria-pressed="${isLiked}" data-action="like">${icons.heart}</button>
          <button class="icon-button" type="button" aria-label="Comment" data-action="comment">${icons.comment}</button>
          <button class="icon-button" type="button" aria-label="Share post" data-action="share">${icons.share}</button>
          <button class="icon-button save${isSaved ? " saved" : ""}" type="button" aria-label="${isSaved ? "Remove from saved" : "Save"}" aria-pressed="${isSaved}" data-action="save">${icons.save}</button>
        </div>
        <div class="likes"><strong>${formatLikes(post.likes + (isLiked ? 1 : 0))}</strong> likes</div>
        <p class="caption"><strong>${escapeHtml(post.username)}</strong>${escapeHtml(post.caption)}</p>
        <button class="comments-link" type="button" data-action="comments">${post.commentCount ? `View all ${post.commentCount} comments` : "Be the first to comment"}</button>
        <div class="comment-list">${comments.map(comment => `<p class="comment"><strong>${escapeHtml(comment.username)}</strong>${escapeHtml(comment.text)}</p>`).join("")}</div>
        <time class="timestamp">${escapeHtml(post.time || "Just now")}</time>
        <form class="add-comment" data-action="add-comment" aria-label="Add a comment to ${escapeHtml(post.username)}">
          <img class="comment-avatar" src="${escapeHtml(state.profile.avatar)}" alt="">
          <input type="text" maxlength="300" placeholder="Add a comment…" aria-label="Add a comment">
          <button class="comment-emoji" type="button" aria-label="Add a smile emoji" data-comment-emoji>☺</button>
          <button type="submit" disabled>Post</button>
        </form>
      </article>`;
  }).join("") : `<div class="feed-empty"><h2>You're all caught up</h2><p>Follow more accounts to see their photos and videos here.</p><button type="button" class="text-action" data-view="explore">Explore accounts</button></div>`;
  renderExploreAndProfile();
}

function renderExploreAndProfile() {
  const tile = post => `<button class="explore-tile" type="button" data-open-post="${escapeHtml(post.id)}" aria-label="Open post by ${escapeHtml(post.username)}"><img src="${escapeHtml(post.image)}" alt=""><span>${icons.heart} ${formatLikes(post.likes + (likedPosts.has(post.id) ? 1 : 0))}</span></button>`;
  const exploreTiles = [...posts].reverse().map(tile).join("");
  const profilePosts = posts.filter(post => post.username === selectedProfile);
  const isOwnProfile = selectedProfile === "emily.carter";
  if (!isOwnProfile && activeProfileTab === "saved") activeProfileTab = "posts";
  const profileTiles = activeProfileTab === "saved" ? posts.filter(post => savedPosts.has(post.id)) : profilePosts;
  const profilePostCount = document.getElementById("profile-post-count");
  const profileAvatar = document.getElementById("profile-avatar");
  const profileUsername = document.getElementById("profile-username");
  const profileDisplayName = document.getElementById("profile-display-name");
  const profileBio = document.getElementById("profile-bio");
  const profileWebsite = document.getElementById("profile-website");
  const profileActions = document.getElementById("profile-actions");
  const profileDetails = {
    "emily.carter": { name: "Emily Carter", avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=85", bio: "Collecting little moments ✨", followers: 284, following: 316 },
    "mika.chen": { name: "Mika Chen", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=85", bio: "Somewhere between here and there ✈️", followers: 2847, following: 512 },
    "noahfilms": { name: "Noah Williams", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=85", bio: "Finding stories in the everyday 🎞️", followers: 5179, following: 742 },
    "sophiab": { name: "Sophia Brown", avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=240&q=85", bio: "Little moments, big memories ☀️", followers: 3251, following: 608 },
    "studio.moon": { name: "Studio Moon", avatar: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=240&q=85", bio: "A creative studio for slow living.", followers: 1923, following: 231 },
    "ontheroad": { name: "On the Road", avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=85", bio: "Taking the scenic route 🏕️", followers: 4106, following: 389 },
    "luna.design": { name: "Luna", avatar: suggestedAccounts[0].avatar, bio: "Interiors, objects & the spaces between.", followers: 1482, following: 421 },
    "alex.travel": { name: "Alex", avatar: suggestedAccounts[1].avatar, bio: "Collecting passport stamps 🌍", followers: 982, following: 533 },
    "daniel.k": { name: "Daniel", avatar: suggestedAccounts[2].avatar, bio: "Making things and making a mess.", followers: 736, following: 390 },
    "maya.arts": { name: "Maya", avatar: suggestedAccounts[3].avatar, bio: "Art, color, and other happy things 🎨", followers: 2104, following: 685 },
    "framebyframe": { name: "Frame by Frame", avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=85", bio: "Stories told one frame at a time.", followers: 1205, following: 402 },
    "madebyhana": { name: "Hana", avatar: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=240&q=85", bio: "Making things with care 🌱", followers: 894, following: 610 },
    "sam.cooks": { name: "Sam", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=85", bio: "A little bit of everything, extra garlic.", followers: 1763, following: 450 }
  };
  const profile = selectedProfile === "emily.carter" ? {
    ...profileDetails["emily.carter"],
    name: state.profile.displayName,
    avatar: state.profile.avatar,
    bio: state.profile.bio
  } : profileDetails[selectedProfile] || {
    name: selectedProfile,
    avatar: posts.find(post => post.username === selectedProfile)?.avatar || "",
    bio: "",
    followers: 0,
    following: 0
  };
  document.getElementById("explore-grid").innerHTML = exploreTiles || '<p class="feed-empty">No posts to explore yet.</p>';
  document.getElementById("profile-grid").innerHTML = profileTiles.length
    ? [...profileTiles].reverse().map(tile).join("")
    : activeProfileTab === "saved"
      ? '<div class="profile-empty"><h2>Save posts</h2><p>Posts you save will appear here.</p></div>'
      : isOwnProfile
        ? '<div class="profile-empty"><h2>Share photos</h2><p>When you share photos, they’ll appear on your profile.</p><button type="button" data-action="profile-create">Share your first photo</button></div>'
        : '<div class="profile-empty"><h2>No posts yet</h2><p>When this account shares photos, they’ll appear here.</p></div>';
  profileAvatar.src = profile.avatar;
  profileAvatar.alt = profile.name;
  profileUsername.textContent = selectedProfile;
  profileDisplayName.textContent = profile.name;
  profileBio.textContent = profile.bio;
  const website = isOwnProfile && /^https?:\/\/\S+$/i.test(state.profile.website) ? state.profile.website : "";
  profileWebsite.hidden = !website;
  if (website) {
    profileWebsite.href = website;
    profileWebsite.textContent = new URL(website).hostname;
  }
  profilePostCount.textContent = String(profilePosts.length);
  document.getElementById("profile-follower-count").textContent = formatLikes(profile.followers + (following.has(selectedProfile) ? 1 : 0));
  document.getElementById("profile-following-count").textContent = formatLikes(profile.following);
  document.querySelector('[data-profile-tab="saved"]').hidden = !isOwnProfile;
  profileActions.innerHTML = isOwnProfile
    ? '<button type="button" data-action="edit-profile">Edit profile</button>'
    : `<button class="profile-follow follow" type="button" data-follow="${escapeHtml(selectedProfile)}">Follow</button><button class="profile-message" type="button" data-message-user="${escapeHtml(selectedProfile)}">Message</button>`;
  document.querySelector(".nav-avatar").src = state.profile.avatar;
  document.querySelector('.mobile-nav-item[data-view="profile"] img').src = state.profile.avatar;
  document.querySelector('.story[data-story="Your story"] img').src = state.profile.avatar;
  document.querySelector(".suggestions > .account-row img").src = state.profile.avatar;
  document.querySelector('.suggestions > .account-row [data-profile="emily.carter"] span').textContent = state.profile.displayName;
  document.querySelectorAll(".profile-tabs [data-profile-tab]").forEach(button => {
    const active = button.dataset.profileTab === activeProfileTab;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  const reels = posts.map(post => `<article class="reel-card" data-reel-post="${escapeHtml(post.id)}"><img src="${escapeHtml(post.image)}" alt=""><div class="reel-shade"></div><div class="reel-owner"><img src="${escapeHtml(post.username === "emily.carter" ? state.profile.avatar : post.avatar)}" alt=""><button class="reel-profile" type="button" data-profile="${escapeHtml(post.username)}">${escapeHtml(post.username)}</button><button class="follow" type="button" data-follow="${escapeHtml(post.username)}">Follow</button></div><p>${escapeHtml(post.caption)}</p><span class="reel-audio">♫ Original audio</span><button class="reel-like${likedPosts.has(post.id) ? " liked" : ""}" type="button" data-action="reel-like" aria-label="${likedPosts.has(post.id) ? "Unlike reel" : "Like reel"}" aria-pressed="${likedPosts.has(post.id)}">${icons.heart}<b>${formatLikes(post.likes + (likedPosts.has(post.id) ? 1 : 0))}</b></button></article>`).join("");
  document.getElementById("reels-view").innerHTML = `<div class="reels-heading"><h1>Reels</h1><p>Short videos, made for you.</p></div><div class="reels-list">${reels}</div>`;
  syncFollowButtons();
}

function syncFollowButtons() {
  document.querySelectorAll("[data-follow], .follow").forEach(button => {
    const username = button.dataset.follow || button.closest(".account-row")?.querySelector("strong")?.textContent;
    if (!username) return;
    const isFollowing = following.has(username);
    button.textContent = isFollowing ? "Following" : "Follow";
    button.classList.toggle("following", isFollowing);
    button.setAttribute("aria-pressed", String(isFollowing));
  });
}

renderPosts();
document.querySelectorAll(".feed-tab").forEach(button => {
  button.classList.toggle("active", button.dataset.feed === state.feed);
  button.setAttribute("aria-selected", String(button.dataset.feed === state.feed));
  button.addEventListener("click", () => {
    state.feed = button.dataset.feed;
    document.querySelectorAll(".feed-tab").forEach(tab => {
      tab.classList.toggle("active", tab === button);
      tab.setAttribute("aria-selected", String(tab === button));
    });
    renderPosts();
    persistState();
  });
});

function findPost(element) {
  return posts.find(post => post.id === element.closest(".post")?.dataset.post);
}

function toggleLike(button, post) {
  if (!post) return;
  const alreadyLiked = likedPosts.has(post.id);
  if (alreadyLiked) likedPosts.delete(post.id);
  else likedPosts.add(post.id);
  button.classList.toggle("liked", !alreadyLiked);
  button.setAttribute("aria-pressed", String(!alreadyLiked));
  button.setAttribute("aria-label", alreadyLiked ? "Like" : "Unlike");
  const count = button.closest(".post").querySelector(".likes strong");
  count.textContent = formatLikes(post.likes + (alreadyLiked ? 0 : 1));
  renderExploreAndProfile();
  persistState();
}

document.addEventListener("click", async event => {
  const emojiButton = event.target.closest("[data-comment-emoji]");
  if (emojiButton) {
    const input = emojiButton.closest(".add-comment").querySelector("input");
    input.setRangeText("😊", input.selectionStart, input.selectionEnd, "end");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
    return;
  }

  const followButton = event.target.closest("[data-follow], .follow");
  if (followButton) {
    const username = followButton.dataset.follow || followButton.closest(".account-row")?.querySelector("strong")?.textContent;
    if (username) {
      const wasFollowing = following.has(username);
      if (wasFollowing) following.delete(username);
      else following.add(username);
      syncFollowButtons();
      if (selectedProfile === username) {
        const count = document.getElementById("profile-follower-count");
        count.textContent = formatLikes(Number(count.textContent.replace(/,/g, "")) + (wasFollowing ? -1 : 1));
      }
      persistState();
    }
    return;
  }

  const profileLink = event.target.closest("[data-profile]");
  if (profileLink) {
    selectedProfile = profileLink.dataset.profile;
    activeProfileTab = "posts";
    renderExploreAndProfile();
    navigateToView("profile");
    return;
  }

  const messageUser = event.target.closest("[data-message-user]");
  if (messageUser) {
    const username = messageUser.dataset.messageUser;
    renderConversation(username);
    openOverlay("messages", true);
    return;
  }

  const tile = event.target.closest("[data-open-post]");
  if (tile) {
    navigateToView("home");
    const post = document.querySelector(`[data-post="${CSS.escape(tile.dataset.openPost)}"]`);
    post?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const action = event.target.closest("[data-action]");
  if (!action) return;
  if (action.dataset.action === "edit-profile") {
    if (selectedProfile !== "emily.carter") return;
    pendingProfileAvatar = state.profile.avatar;
    profileNameInput.setCustomValidity("");
    profileWebsiteInput.setCustomValidity("");
    document.getElementById("profile-display-name-input").value = state.profile.displayName;
    document.getElementById("profile-bio-input").value = state.profile.bio;
    document.getElementById("profile-website-input").value = state.profile.website;
    document.getElementById("edit-profile-avatar").src = state.profile.avatar;
    document.getElementById("profile-bio-count").textContent = `${state.profile.bio.length}/150`;
    openOverlay("edit-profile");
    return;
  }
  const postElement = action.closest(".post");
  const post = findPost(action);
  if (action.dataset.action === "like") {
    toggleLike(action, post);
  } else if (action.dataset.action === "save") {
    const isSaved = savedPosts.has(post?.id);
    if (post) {
      if (isSaved) savedPosts.delete(post.id);
      else savedPosts.add(post.id);
      action.classList.toggle("saved", !isSaved);
      action.setAttribute("aria-pressed", String(!isSaved));
      action.setAttribute("aria-label", isSaved ? "Save" : "Remove from saved");
      renderExploreAndProfile();
      persistState();
    }
  } else if (action.dataset.action === "share") {
    const shareUrl = `${window.location.origin}${window.location.pathname}#post/${encodeURIComponent(post?.id || "")}`;
    try {
      if (navigator.share) await navigator.share({ title: `Post by ${post.username}`, url: shareUrl });
      else {
        await navigator.clipboard.writeText(shareUrl);
        showToast("Link copied to clipboard");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Could not share this post.", error);
        showToast("Sharing isn't available in this browser.");
      }
    }
  } else if (action.dataset.action === "comment") {
    postElement?.querySelector(".add-comment input")?.focus();
  } else if (action.dataset.action === "comments") {
    const expanded = action.classList.toggle("expanded");
    action.textContent = expanded ? "Hide comments" : `View all ${post.commentCount || 0} comments`;
    postElement?.querySelector(".comment-list")?.classList.toggle("expanded", expanded);
    postElement?.querySelector(".add-comment input")?.focus();
  } else if (action.dataset.action === "more") {
    selectedPostForMenu = post?.id || null;
    const option = document.querySelector('[data-post-option="follow"]');
    option.textContent = post && following.has(post.username) ? `Unfollow ${post.username}` : `Follow ${post?.username || "account"}`;
    openOverlay("post-options");
  } else if (action.dataset.action === "reel-like") {
    const reelPost = posts.find(item => item.id === action.closest("[data-reel-post]")?.dataset.reelPost);
    if (reelPost) {
      const alreadyLiked = likedPosts.has(reelPost.id);
      if (alreadyLiked) likedPosts.delete(reelPost.id);
      else likedPosts.add(reelPost.id);
      document.querySelectorAll(`[data-reel-post="${CSS.escape(reelPost.id)}"] .reel-like`).forEach(button => {
        button.classList.toggle("liked", !alreadyLiked);
        button.setAttribute("aria-pressed", String(!alreadyLiked));
        button.setAttribute("aria-label", alreadyLiked ? "Like reel" : "Unlike reel");
        button.querySelector("b").textContent = formatLikes(reelPost.likes + (alreadyLiked ? 0 : 1));
      });
      document.querySelectorAll(`.post[data-post="${CSS.escape(reelPost.id)}"]`).forEach(postElement => {
        const likeButton = postElement.querySelector(".like");
        likeButton.classList.toggle("liked", !alreadyLiked);
        likeButton.setAttribute("aria-pressed", String(!alreadyLiked));
        likeButton.setAttribute("aria-label", alreadyLiked ? "Like" : "Unlike");
        postElement.querySelector(".likes strong").textContent = formatLikes(reelPost.likes + (alreadyLiked ? 0 : 1));
      });
      document.querySelectorAll(`.explore-tile[data-open-post="${CSS.escape(reelPost.id)}"] span`).forEach(label => {
        label.lastChild.textContent = ` ${formatLikes(reelPost.likes + (alreadyLiked ? 0 : 1))}`;
      });
      persistState();
    }
  } else if (action.dataset.action === "profile-create") {
    openOverlay("create");
  }
});

document.addEventListener("dblclick", event => {
  const media = event.target.closest('.post-media[data-action="double-like"]');
  if (!media) return;
  const postElement = media.closest(".post");
  const post = findPost(media);
  const like = postElement.querySelector(".like");
  const heart = media.querySelector(".double-tap-heart");
  heart.classList.remove("animate");
  void heart.offsetWidth;
  heart.classList.add("animate");
  if (post && !likedPosts.has(post.id)) toggleLike(like, post);
});

document.addEventListener("input", event => {
  if (event.target.matches(".add-comment input")) {
    event.target.form.querySelector('[type="submit"]').disabled = !event.target.value.trim();
  }
});

document.addEventListener("submit", event => {
  if (!event.target.matches(".add-comment")) return;
  event.preventDefault();
  const input = event.target.querySelector("input");
  const text = input.value.trim();
  const post = findPost(event.target);
  if (!text || !post) return;
  post.comments ||= [];
  post.comments.push({ username: "emily.carter", text });
  post.commentCount = (post.commentCount || 0) + 1;
  persistState();
  renderPosts();
  showToast("Comment added");
});

document.querySelectorAll(".nav-item[data-view], .mobile-nav-item[data-view]").forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.view === "profile") {
      selectedProfile = "emily.carter";
      activeProfileTab = "posts";
      renderExploreAndProfile();
    }
    navigateToView(button.dataset.view);
  });
});

document.querySelector(".more-nav").addEventListener("click", () => openOverlay("more"));
document.getElementById("switch-account").addEventListener("click", () => {
  showToast("Only one local demo account is available.");
});
document.getElementById("more-dialog").querySelector(".dialog-close").addEventListener("click", closeOverlay);
document.getElementById("more-dialog").addEventListener("click", event => {
  const action = event.target.closest("[data-more-action]")?.dataset.moreAction;
  if (!action) {
    if (event.target === event.currentTarget) closeOverlay();
    return;
  }
  if (action === "saved") {
    selectedProfile = "emily.carter";
    activeProfileTab = "saved";
    renderExploreAndProfile();
    navigateToView("profile");
  } else if (action === "notifications") {
    openOverlay("notifications");
  } else {
    closeOverlay();
    showToast(action === "switch" ? "Only one local demo account is available." : "Settings aren't available in this local demo.");
  }
});
document.getElementById("post-options-dialog").addEventListener("click", async event => {
  const action = event.target.closest("[data-post-option]")?.dataset.postOption;
  if (!action) {
    if (event.target === event.currentTarget) closeOverlay();
    return;
  }
  const post = posts.find(item => item.id === selectedPostForMenu);
  if (action === "follow" && post) {
    if (following.has(post.username)) following.delete(post.username);
    else following.add(post.username);
    syncFollowButtons();
    persistState();
    showToast(following.has(post.username) ? `Following ${post.username}` : `Unfollowed ${post.username}`);
  } else if (action === "copy" && post) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}#post/${encodeURIComponent(post.id)}`);
      showToast("Link copied to clipboard");
    } catch (error) {
      console.error("Could not copy this post link.", error);
      showToast("Copying isn't available in this browser.");
    }
  } else if (action === "report") {
    showToast("Reporting requires an account and isn't available in this demo.");
  }
  closeOverlay();
});
function setView(view) {
  if (!viewNames.has(view)) view = "home";
  currentView = view;
  const home = view === "home";
  document.querySelector(".stories").hidden = !home;
  document.querySelector(".feed-tabs").hidden = !home;
  feed.hidden = !home;
  document.getElementById("explore-view").hidden = view !== "explore";
  document.getElementById("reels-view").hidden = view !== "reels";
  document.getElementById("profile-view").hidden = view !== "profile";
  document.querySelectorAll(".nav-item[data-view], .mobile-nav-item[data-view]").forEach(button => {
    button.classList.toggle("active", button.dataset.view === view);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function navigateToView(view) {
  if (!viewNames.has(view) || (currentView === view && !currentOverlay)) return;
  const route = { instagramView: view, instagramOverlay: null };
  history.pushState(route, "", `#${view}`);
  applyRoute(route);
}

function applyRoute(route) {
  const view = viewNames.has(route?.instagramView) ? route.instagramView : "home";
  const overlay = overlayNames.has(route?.instagramOverlay) ? route.instagramOverlay : null;
  setView(view);
  setOverlay(overlay, Boolean(route?.instagramThread));
  if (route?.instagramPostId) {
    setTimeout(() => {
      const postElement = document.querySelector(`[data-post="${CSS.escape(route.instagramPostId)}"]`);
      postElement?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  }
}

function setOverlay(name, thread = false) {
  if (currentOverlay && currentOverlay !== "search") {
    const previousDialog = document.getElementById(`${currentOverlay}-dialog`);
    if (previousDialog?.open) previousDialog.close();
  }
  searchPanel?.classList.toggle("open", name === "search");
  if (name && name !== "search") {
    const dialog = document.getElementById(`${name}-dialog`);
    if (dialog && !dialog.open) dialog.showModal();
  }
  const messagesDialog = document.getElementById("messages-dialog");
  messagesDialog?.classList.toggle("thread-open", name === "messages" && thread);
  currentOverlay = name;
  currentThread = name === "messages" && thread;
}

function openOverlay(name, thread = false) {
  if (!overlayNames.has(name)) return;
  if (currentOverlay === name && currentThread === thread) return;
  const route = { instagramView: currentView, instagramOverlay: name, instagramThread: thread };
  history.pushState(route, "", `#${name}${thread ? "/thread" : ""}`);
  applyRoute(route);
}

function closeOverlay() {
  if (!currentOverlay) return;
  if (history.state?.instagramOverlay === currentOverlay) {
    history.back();
  } else {
    const route = { instagramView: currentView, instagramOverlay: null };
    history.pushState(route, "", `#${currentView}`);
    applyRoute(route);
  }
}

window.addEventListener("popstate", event => {
  applyRoute(event.state);
});

setView(currentView);

document.querySelectorAll(".instagram-wordmark").forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();
    navigateToView("home");
  });
});

document.addEventListener("click", event => {
  const viewButton = event.target.closest("[data-view='explore']");
  if (viewButton && viewButton.classList.contains("text-action")) navigateToView("explore");
});

const searchPanel = document.getElementById("search-panel");
const searchInput = document.getElementById("search-input");
["search-nav", "mobile-search"].forEach(id => {
  document.getElementById(id)?.addEventListener("click", () => {
    if (currentOverlay === "search") closeOverlay();
    else {
      openOverlay("search");
      setTimeout(() => searchInput.focus(), 100);
    }
  });
});

function renderSearch(term) {
  const results = document.getElementById("search-results");
  const normalized = term.trim().toLowerCase();
  const accounts = [
    { username: "emily.carter", name: state.profile.displayName, avatar: state.profile.avatar },
    { username: "mika.chen", name: "Mika Chen", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80" },
    { username: "noahfilms", name: "Noah Williams", avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=80&q=80" },
    { username: "sophiab", name: "Sophia Brown", avatar: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=80&q=80" },
    { username: "studio.moon", name: "Studio Moon", avatar: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=80&q=80" },
    { username: "ontheroad", name: "On the Road", avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=80&q=80" },
    ...suggestedAccounts
  ].filter(account => !normalized || `${account.username} ${account.name}`.toLowerCase().includes(normalized));
  results.innerHTML = `<strong>${normalized ? "Accounts" : "Recent"}</strong>${accounts.length
    ? accounts.map(account => `<button type="button" data-search-account="${escapeHtml(account.username)}"><img src="${escapeHtml(account.avatar)}" alt=""><span><b>${escapeHtml(account.username)}</b><small>${escapeHtml(account.name)} · Instagram</small></span></button>`).join("")
    : '<p class="no-results">No accounts found. Try another search.</p>'}`;
}

searchInput.addEventListener("input", () => renderSearch(searchInput.value));
renderSearch("");
document.getElementById("search-results").addEventListener("click", event => {
  const item = event.target.closest("[data-search-account]");
  if (!item) return;
  searchInput.value = item.dataset.searchAccount;
  selectedProfile = item.dataset.searchAccount;
  activeProfileTab = "posts";
  renderExploreAndProfile();
  navigateToView("profile");
});

const createDialog = document.getElementById("create-dialog");
const createPreview = document.getElementById("create-preview");
const createForm = document.getElementById("create-form");
const fileInput = document.getElementById("file-input");
const captionInput = document.getElementById("post-caption");
let selectedImage = "";
let pendingProfileAvatar = state.profile.avatar;
const editProfileForm = document.getElementById("edit-profile-form");
const profileNameInput = document.getElementById("profile-display-name-input");
const profileBioInput = document.getElementById("profile-bio-input");
const profileWebsiteInput = document.getElementById("profile-website-input");
const profilePhotoInput = document.getElementById("profile-photo-input");
const editProfileAvatar = document.getElementById("edit-profile-avatar");

document.getElementById("change-profile-photo").addEventListener("click", () => profilePhotoInput.click());
profilePhotoInput.addEventListener("change", async () => {
  const file = profilePhotoInput.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("Choose an image for your profile photo.");
    profilePhotoInput.value = "";
    return;
  }
  try {
    pendingProfileAvatar = await readImageAsJpeg(file, 512, 0.84);
    editProfileAvatar.src = pendingProfileAvatar;
  } catch (error) {
    console.error("Could not process the selected profile photo.", error);
    showToast(error.message);
  }
});

profileBioInput.addEventListener("input", () => {
  document.getElementById("profile-bio-count").textContent = `${profileBioInput.value.length}/150`;
});
profileNameInput.addEventListener("input", () => {
  profileNameInput.setCustomValidity(profileNameInput.value.trim() ? "" : "Enter a display name.");
});
profileWebsiteInput.addEventListener("input", () => {
  const value = profileWebsiteInput.value.trim();
  if (!value) {
    profileWebsiteInput.setCustomValidity("");
    return;
  }
  try {
    const url = new URL(value);
    profileWebsiteInput.setCustomValidity(["http:", "https:"].includes(url.protocol) ? "" : "Use a website URL starting with http:// or https://.");
  } catch {
    profileWebsiteInput.setCustomValidity("");
  }
});
editProfileForm.addEventListener("submit", event => {
  event.preventDefault();
  profileNameInput.setCustomValidity(profileNameInput.value.trim() ? "" : "Enter a display name.");
  const rawWebsite = profileWebsiteInput.value.trim();
  let website = "";
  if (rawWebsite) {
    try {
      const url = new URL(rawWebsite);
      if (!["http:", "https:"].includes(url.protocol)) {
        profileWebsiteInput.setCustomValidity("Use a website URL starting with http:// or https://.");
      } else {
        profileWebsiteInput.setCustomValidity("");
        website = url.href;
      }
    } catch {
      profileWebsiteInput.setCustomValidity("Enter a complete website URL.");
    }
  } else {
    profileWebsiteInput.setCustomValidity("");
  }
  if (!editProfileForm.reportValidity()) return;

  const previousProfile = state.profile;
  state.profile = {
    displayName: profileNameInput.value.trim(),
    bio: profileBioInput.value.trim(),
    website,
    avatar: pendingProfileAvatar
  };
  if (!persistState()) {
    state.profile = previousProfile;
    renderPosts();
    return;
  }
  renderPosts();
  closeOverlay();
  showToast("Profile updated");
});
document.querySelector("#edit-profile-dialog .dialog-close").addEventListener("click", closeOverlay);
document.querySelector("#edit-profile-dialog [data-close-profile]").addEventListener("click", closeOverlay);

["create-nav", "mobile-create"].forEach(id => {
  document.getElementById(id)?.addEventListener("click", () => openOverlay("create"));
});
document.querySelector("#create-dialog .dialog-close").addEventListener("click", closeOverlay);
document.getElementById("choose-file").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("Choose an image to create a post.");
    fileInput.value = "";
    return;
  }
  try {
    selectedImage = await readImageAsJpeg(file, 1440, 0.82);
    createPreview.classList.add("has-image");
    createPreview.style.backgroundImage = `url("${selectedImage}")`;
    createForm.hidden = false;
    document.getElementById("create-title").textContent = "New post";
    document.getElementById("share-post").disabled = false;
  } catch (error) {
    console.error("Could not process the selected post image.", error);
    showToast(error.message);
  }
});
captionInput.addEventListener("input", () => {
  document.getElementById("caption-count").textContent = `${captionInput.value.length.toLocaleString()}/2,200`;
});
createForm.addEventListener("submit", event => {
  event.preventDefault();
  if (!selectedImage) return;
  posts.unshift({
    id: `post-${Date.now()}`,
    username: "emily.carter",
    avatar: state.profile.avatar,
    location: "",
    image: selectedImage,
    likes: 0,
    caption: captionInput.value.trim(),
    comments: [],
    time: "Just now"
  });
  state.feed = "for-you";
  document.querySelectorAll(".feed-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.feed === "for-you");
    tab.setAttribute("aria-selected", String(tab.dataset.feed === "for-you"));
  });
  try {
    persistState();
    renderPosts();
    closeOverlay();
    showToast("Your post has been shared");
  } catch (error) {
    console.error("Could not publish this post.", error);
  }
  createForm.reset();
  fileInput.value = "";
  captionInput.value = "";
  selectedImage = "";
  createForm.hidden = true;
  createPreview.classList.remove("has-image");
  createPreview.style.backgroundImage = "";
  document.getElementById("create-title").textContent = "Create new post";
  document.getElementById("share-post").disabled = true;
});

document.querySelectorAll(".story").forEach(story => {
  story.addEventListener("click", () => {
    const name = story.dataset.story;
    const avatar = story.querySelector("img").src;
    story.classList.add("seen");
    document.getElementById("story-name").textContent = name;
    document.getElementById("story-avatar").src = avatar;
    document.getElementById("story-image").src = name === "Your story"
      ? avatar.replace("w=160", "w=800")
      : "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=800&q=88";
    openOverlay("story");
  });
});

const storyDialog = document.getElementById("story-dialog");
document.querySelector(".story-close").addEventListener("click", closeOverlay);
storyDialog.addEventListener("click", event => {
  if (event.target === storyDialog) closeOverlay();
});
let storyTimer;
storyDialog.addEventListener("close", () => clearTimeout(storyTimer));
storyDialog.addEventListener("animationend", event => {
  if (event.target.matches(".story-progress span") && storyDialog.open) closeOverlay();
});

const activityDialog = document.getElementById("activity-dialog");
["notifications-nav", "mobile-notifications"].forEach(id => {
  document.getElementById(id)?.addEventListener("click", () => openOverlay("notifications"));
});
document.querySelector("#activity-dialog .dialog-close").addEventListener("click", closeOverlay);
document.querySelector("#activity-dialog").addEventListener("click", event => {
  if (event.target === activityDialog) closeOverlay();
});
["messages-nav", "mobile-messages"].forEach(id => {
  document.getElementById(id)?.addEventListener("click", () => openOverlay("messages"));
});

const messagesDialog = document.getElementById("messages-dialog");
const inboxContacts = messagesDialog.querySelector(".inbox-contacts");
const conversationSeed = {
  "mika.chen": [
    { text: "You have to come back here with me next summer!", outgoing: false },
    { text: "Already looking at flights ✨", outgoing: true },
    { text: "That view was so good ✨", outgoing: false }
  ]
};
let activeContact = "mika.chen";

function getAccountAvatar(username) {
  if (username === "emily.carter") return state.profile.avatar;
  return posts.find(post => post.username === username)?.avatar
    || suggestedAccounts.find(account => account.username === username)?.avatar
    || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80";
}

function ensureInboxContact(username) {
  let contact = [...inboxContacts.querySelectorAll(".inbox-contact")].find(item => item.dataset.contact === username);
  if (contact) return contact;
  contact = document.createElement("button");
  contact.className = "inbox-contact";
  contact.type = "button";
  contact.dataset.contact = username;
  const avatar = document.createElement("img");
  avatar.src = getAccountAvatar(username);
  avatar.alt = "";
  const details = document.createElement("span");
  const name = document.createElement("b");
  name.textContent = username;
  const preview = document.createElement("small");
  preview.textContent = "Start a conversation";
  details.append(name, preview);
  contact.append(avatar, details);
  inboxContacts.append(contact);
  return contact;
}

function renderConversation(username) {
  activeContact = username;
  const contact = ensureInboxContact(username);
  inboxContacts.querySelectorAll(".inbox-contact").forEach(item => item.classList.toggle("active", item === contact));
  document.getElementById("thread-name").textContent = username;
  const thread = document.getElementById("thread-messages");
  thread.replaceChildren();
  const time = document.createElement("p");
  time.className = "message-time";
  time.textContent = "TODAY";
  thread.append(time);
  const messages = state.conversations[username] || conversationSeed[username] || [];
  messages.forEach(item => {
    const bubble = document.createElement("p");
    bubble.className = `bubble ${item.outgoing ? "outgoing" : "incoming"}`;
    bubble.textContent = item.text;
    thread.append(bubble);
  });
}

messagesDialog.querySelector(".dialog-close").addEventListener("click", () => {
  if (messagesDialog.classList.contains("thread-open") && window.matchMedia("(max-width: 735px)").matches) {
    closeOverlay();
  } else {
    closeOverlay();
  }
});
messagesDialog.addEventListener("click", event => {
  if (event.target === messagesDialog) closeOverlay();
});
inboxContacts.addEventListener("click", event => {
  const contact = event.target.closest(".inbox-contact");
  if (!contact) return;
  renderConversation(contact.dataset.contact);
  if (window.matchMedia("(max-width: 735px)").matches) openOverlay("messages", true);
});
document.getElementById("inbox-filter").addEventListener("input", event => {
  const query = event.target.value.toLowerCase();
  document.querySelectorAll(".inbox-contact").forEach(contact => {
    contact.hidden = !contact.dataset.contact.includes(query);
  });
});
document.getElementById("message-form").addEventListener("submit", event => {
  event.preventDefault();
  const input = document.getElementById("message-input");
  const text = input.value.trim();
  if (!text) return;
  const message = document.createElement("p");
  message.className = "bubble outgoing";
  message.textContent = text;
  document.getElementById("thread-messages").append(message);
  state.conversations[activeContact] ||= [];
  if (activeContact in conversationSeed && state.conversations[activeContact].length === 0) {
    state.conversations[activeContact] = [...conversationSeed[activeContact]];
  }
  state.conversations[activeContact].push({ text, outgoing: true });
  const contact = ensureInboxContact(activeContact);
  const preview = contact.querySelector("small");
  if (preview) preview.textContent = `${text} · now`;
  persistState();
  input.value = "";
  message.scrollIntoView({ block: "nearest", behavior: "smooth" });
});
messagesDialog.querySelector(".inbox-heading button").addEventListener("click", () => {
  const filter = document.getElementById("inbox-filter");
  filter.placeholder = "Search conversations";
  filter.focus();
  showToast("Choose an account from your conversations.");
});
messagesDialog.querySelector(".message-composer button[aria-label='Add attachment']").addEventListener("click", () => {
  showToast("Attachments aren't available in this local demo.");
});

renderConversation(activeContact);
applyRoute(history.state);

[createDialog, document.getElementById("edit-profile-dialog"), storyDialog, activityDialog, messagesDialog, document.getElementById("more-dialog"), document.getElementById("post-options-dialog")].forEach(dialog => {
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    closeOverlay();
  });
});

document.querySelector(".suggestion-heading button").addEventListener("click", event => {
  const expanded = document.getElementById("suggestion-list").classList.toggle("show-all");
  event.currentTarget.textContent = expanded ? "See Less" : "See All";
});

document.querySelector(".profile-tabs").addEventListener("click", event => {
  const tab = event.target.closest("[data-profile-tab]");
  if (!tab) return;
  activeProfileTab = tab.dataset.profileTab;
  renderExploreAndProfile();
});

// Blog listing (blog.html) and latest posts on the home page, from the Wix Blog
import { createBlogFeedStore } from "/js/wix/blog-feed-store.js";
import { fetchPosts } from "/js/wix/posts.js";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function card(p) {
  const href = "/post.html?slug=" + encodeURIComponent(p.slug);
  const cover = p.coverUrl
    ? '<img src="' + esc(p.coverUrl) + '" alt="' + esc(p.coverAlt || "") + '" loading="lazy">'
    : "<span>" + esc(p.title) + "</span>";
  const meta = [];
  if (p.dateLabel) meta.push('<time datetime="' + esc(p.dateISO || "") + '">' + esc(p.dateLabel) + "</time>");
  if (p.minutesToRead) meta.push(esc(p.minutesToRead) + " min read");
  if (p.authorName) meta.push(esc(p.authorName));
  return '<a class="card post-card" href="' + href + '"><div class="cover">' + cover + '</div><div class="body">' +
    '<div class="meta">' + meta.join(" &middot; ") + "</div><h3>" + esc(p.title) + "</h3>" +
    (p.excerpt ? "<p>" + esc(p.excerpt) + "</p>" : "") + '<span class="more">Read article &rarr;</span></div></a>';
}

// full feed
const feedEl = document.getElementById("feed");
if (feedEl) {
  const chipsEl = document.getElementById("cats");
  const statusEl = document.getElementById("feedStatus");
  const moreBtn = document.getElementById("more");
  const feed = createBlogFeedStore();
  chipsEl.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-cat]");
    if (b) feed.setActiveCategoryId(b.dataset.cat || null);
  });
  moreBtn.addEventListener("click", () => feed.loadMore().catch(() => {}));
  const render = (s) => {
    const cats = (s.categories || []).filter((c) => c.postCount > 0);
    chipsEl.innerHTML = cats.length
      ? '<button class="chip-btn" data-cat="" aria-pressed="' + !s.activeCategoryId + '">All</button>' +
        cats.map((c) => '<button class="chip-btn" data-cat="' + esc(c.id) + '" aria-pressed="' + (s.activeCategoryId === c.id) + '">' + esc(c.label) + "</button>").join("")
      : "";
    if (s.error) statusEl.textContent = "Couldn't load posts right now. Please refresh.";
    else if (s.posts === null) statusEl.textContent = "Loading articles…";
    else if (!s.posts.length) statusEl.textContent = "No posts yet.";
    else statusEl.textContent = "";
    feedEl.innerHTML = (s.posts || []).map(card).join("");
    moreBtn.hidden = !s.hasMore;
    moreBtn.disabled = !!s.loadingMore;
  };
  feed.subscribe(render);
  render(feed.getState());
  feed.start();
}

// home page: latest three
const latestEl = document.getElementById("latest");
if (latestEl) {
  fetchPosts().then((r) => {
    const posts = (r.posts || []).slice(0, 3);
    if (!posts.length) { document.getElementById("latestSection").hidden = true; return; }
    latestEl.innerHTML = posts.map(card).join("");
  }).catch(() => { document.getElementById("latestSection").hidden = true; });
}
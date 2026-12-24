// Blog listing (blog.html) and latest posts on the home page, from the Wix Blog
import { createBlogFeedStore } from "/js/wix/blog-feed-store.js";
import { fetchPosts } from "/js/wix/posts.js";
import { esc, postCard as card } from "/js/post-view.js";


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
  const prebuilt = feedEl.children.length > 0; // article cards already in the page: keep them until live data arrives
  const render = (s) => {
    if (prebuilt && !s.posts?.length) return;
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
    if (!posts.length && !latestEl.children.length) { document.getElementById("latestSection").hidden = true; return; }
    if (posts.length) latestEl.innerHTML = posts.map(card).join("");
  }).catch(() => { if (!latestEl.children.length) document.getElementById("latestSection").hidden = true; });
}
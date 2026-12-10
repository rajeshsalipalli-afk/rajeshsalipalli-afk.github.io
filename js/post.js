// Single blog post page (post.html?slug=...)
import { createPostStore } from "/js/wix/post-store.js";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const root = document.getElementById("post");
const slug = new URLSearchParams(location.search).get("slug") || "";
const store = createPostStore({ slug });

root.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-like]");
  if (b) store.toggleLike().catch(() => {});
});

function render(s) {
  if (s.notFound || !slug) {
    root.innerHTML = '<a class="back" href="/blog.html">&larr; All articles</a><h1>Article not found</h1><p class="meta">This post may have been removed or is not published yet.</p>';
    return;
  }
  if (!s.post) {
    root.innerHTML = '<p class="status">' + (s.error ? "Couldn't load this article. Please refresh." : "Loading…") + "</p>";
    return;
  }
  const p = s.post;
  document.title = (p.seoTitle || p.title) + " | Rajesh Salipalli";
  const md = document.querySelector('meta[name="description"]');
  if (md && p.seoDescription) md.setAttribute("content", p.seoDescription);
  const meta = [];
  if (p.authorName) meta.push("By " + esc(p.authorName));
  if (p.dateLabel) meta.push('<time datetime="' + esc(p.dateISO || "") + '">' + esc(p.dateLabel) + "</time>");
  if (p.minutesToRead) meta.push(esc(p.minutesToRead) + " min read");
  const body = p.bodyHtml ? p.bodyHtml : (p.paragraphs || []).map((t) => "<p>" + esc(t) + "</p>").join("");
  const tags = (s.tags || []).map((t) => "<span>#" + esc(t.label) + "</span>").join(" ");
  const cats = (s.categories || []).map((c) => esc(c.label)).join(" &middot; ");
  const likeLabel = (s.isLiked ? "&#9829; Liked" : "&#9825; Like") + (s.likeCountLoaded && s.likeCount !== undefined ? " (" + s.likeCount + ")" : "");
  const related = (s.related || []).slice(0, 3).map((r) =>
    '<a class="card post-card" href="/post.html?slug=' + encodeURIComponent(r.slug) + '"><div class="body"><h3>' + esc(r.title) + "</h3>" +
    (r.dateLabel ? '<div class="meta">' + esc(r.dateLabel) + "</div>" : "") + '<span class="more">Read &rarr;</span></div></a>').join("");
  root.innerHTML =
    '<a class="back" href="/blog.html">&larr; All articles</a>' +
    (cats ? '<div class="eyebrow" style="margin-top:22px">' + cats + "</div>" : "") +
    "<h1>" + esc(p.title) + "</h1>" +
    '<div class="meta">' + meta.join(" &middot; ") + "</div>" +
    (p.coverUrl ? '<div class="hero-img"><img src="' + esc(p.coverUrl) + '" alt="' + esc(p.coverAlt || "") + '"></div>' : "") +
    '<div class="prose">' + body + "</div>" +
    (tags ? '<div class="post-tags">' + tags + "</div>" : "") +
    '<button class="btn btn-ghost like" data-like aria-pressed="' + !!s.isLiked + '"' + (s.liking ? " disabled" : "") + ">" + likeLabel + "</button>" +
    (related ? '<div class="related"><h2>Keep reading</h2><div class="posts">' + related + "</div></div>" : "");
}
store.subscribe(render);
render(store.getState());
store.start();
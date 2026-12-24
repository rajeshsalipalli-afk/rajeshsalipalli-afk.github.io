// Single article: pre-built pages at /blog/<slug>/ and post.html?slug=... for articles newer than the last build
import { createPostStore } from "/js/wix/post-store.js";
import { initComments } from "/js/post-comments.js";
import { postHtml, postSeo, postPath, SITE } from "/js/post-view.js";

const root = document.getElementById("post");
const fromPath = location.pathname.match(/^\/blog\/([^/]+)/)?.[1];
const slug = fromPath ? decodeURIComponent(fromPath) : new URLSearchParams(location.search).get("slug") || "";
const prebuilt = !!fromPath;
if (!prebuilt && slug && postPath(slug).startsWith("/blog/")) location.replace(postPath(slug) + location.hash);
const store = createPostStore({ slug });

root.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-like]");
  if (b) store.toggleLike().catch(() => {});
  const sh = e.target.closest("[data-share]");
  if (sh) { e.preventDefault(); share(sh.dataset.share, sh); }
});

/* ---- share buttons ---- */
function shareUrl() { return SITE + postPath(slug); }
function share(kind, btn) {
  const url = shareUrl(), title = document.title.replace(/\s*\|.*$/, ""), u = encodeURIComponent(url), t = encodeURIComponent(title);
  const img = document.querySelector('meta[property="og:image"]')?.content || "";
  const links = {
    whatsapp: "https://wa.me/?text=" + encodeURIComponent(title + " " + url),
    facebook: "https://www.facebook.com/sharer/sharer.php?u=" + u,
    linkedin: "https://www.linkedin.com/sharing/share-offsite/?url=" + u,
    x: "https://twitter.com/intent/tweet?url=" + u + "&text=" + t,
    pinterest: "https://pinterest.com/pin/create/button/?url=" + u + "&media=" + encodeURIComponent(img) + "&description=" + t,
    email: "mailto:?subject=" + t + "&body=" + encodeURIComponent(title + "\n\n" + url)
  };
  if (kind === "native") { navigator.share?.({ title, url }).catch(() => {}); return; }
  if (kind === "copy") {
    const done = () => { const o = btn.innerHTML; btn.textContent = "Copied!"; setTimeout(() => (btn.innerHTML = o), 1800); };
    (navigator.clipboard?.writeText(url) || Promise.reject()).then(done, () => { prompt("Copy this link:", url); });
    return;
  }
  if (kind === "email") { location.href = links.email; return; }
  window.open(links[kind], "share", "width=640,height=600,noopener");
}
function render(s) {
  if (s.notFound || !slug) {
    setMeta("name", "robots", "noindex");
    root.innerHTML = '<a class="back" href="/blog.html">&larr; All articles</a><h1>Article not found</h1><p class="meta">This post may have been removed or is not published yet.</p>';
    return;
  }
  if (!s.post) {
    if (prebuilt) return; // the article is already in the page
    root.innerHTML = '<p class="status">' + (s.error ? "Couldn't load this article. Please refresh." : "Loading…") + "</p>";
    return;
  }
  applySeo(s.post);
  initComments(s.post);
  root.innerHTML = postHtml(s, { nativeShare: !!navigator.share });
}
// Per-article SEO: title, description, keywords, Open Graph, Twitter, canonical and JSON-LD from the admin panel's fields
function setMeta(attr, key, content) {
  if (!content) return;
  let m = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!m) { m = document.createElement("meta"); m.setAttribute(attr, key); document.head.appendChild(m); }
  m.setAttribute("content", content);
}
function applySeo(p) {
  const seo = postSeo(p);
  document.title = seo.title;
  seo.metas.forEach((m) => setMeta(...m));
  let c = document.head.querySelector('link[rel="canonical"]');
  if (!c) { c = document.createElement("link"); c.rel = "canonical"; document.head.appendChild(c); }
  c.href = seo.url;
  if (!document.getElementById("ld-post")) {
    const ld = document.createElement("script"); ld.type = "application/ld+json"; ld.id = "ld-post";
    ld.textContent = JSON.stringify(seo.jsonLd);
    document.head.appendChild(ld);
  }
}
store.subscribe(render);
render(store.getState());
store.start();
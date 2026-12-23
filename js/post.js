// Single blog post page (post.html?slug=...)
import { createPostStore } from "/js/wix/post-store.js";
import { initComments } from "/js/post-comments.js";

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const root = document.getElementById("post");
const slug = new URLSearchParams(location.search).get("slug") || "";
const store = createPostStore({ slug });

root.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-like]");
  if (b) store.toggleLike().catch(() => {});
  const sh = e.target.closest("[data-share]");
  if (sh) { e.preventDefault(); share(sh.dataset.share, sh); }
});

/* ---- share buttons ---- */
function shareUrl() { return "https://rajeshsalipalli-afk.github.io/post.html?slug=" + encodeURIComponent(slug); }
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
const ICONS = {
  whatsapp: '<path d="M12 2a10 10 0 0 0-8.7 15l-1.3 5 5.1-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.3 0 .5l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.1.1.7-.1 1.3z"/>',
  facebook: '<path d="M14 8V6.2c0-.8.2-1.2 1.4-1.2H17V2h-2.6C11.3 2 10 3.5 10 6v2H8v3h2v11h4V11h2.7l.3-3z"/>',
  linkedin: '<path d="M4.98 3.5A2.5 2.5 0 1 1 5 8.5a2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V21h-4z"/>',
  x: '<path d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.3l-4.9-6.4L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.3 4.7H5.5z"/>',
  pinterest: '<path d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 0-2.9l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.5 1.8-2.5.9 0 1.3.6 1.3 1.4 0 .9-.5 2.1-.8 3.3-.2 1 .5 1.8 1.5 1.8 1.8 0 3.1-1.9 3.1-4.6 0-2.4-1.7-4.1-4.2-4.1-2.9 0-4.6 2.2-4.6 4.4 0 .9.3 1.8.8 2.3.1.1.1.2.1.3l-.3 1.2c0 .2-.2.2-.4.1-1.3-.6-2.1-2.5-2.1-4 0-3.3 2.4-6.3 6.9-6.3 3.6 0 6.4 2.6 6.4 6 0 3.6-2.3 6.5-5.4 6.5-1.1 0-2.1-.6-2.4-1.2l-.7 2.5c-.2.9-.9 2.1-1.3 2.8A10 10 0 1 0 12 2z"/>',
  email: '<path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm9 7.2L4 7.3V17h16V7.3zM5.2 7l6.8 4.2L18.8 7z"/>',
  copy: '<path d="M10.6 13.4a1 1 0 0 1 0-1.4l3.5-3.5a3 3 0 1 1 4.2 4.2l-2 2-1.4-1.4 2-2a1 1 0 1 0-1.4-1.4L12 13.4a1 1 0 0 1-1.4 0zm2.8-2.8a1 1 0 0 1 0 1.4L9.9 15.5a3 3 0 1 1-4.2-4.2l2-2 1.4 1.4-2 2a1 1 0 1 0 1.4 1.4L12 10.6a1 1 0 0 1 1.4 0z"/>',
  native: '<path d="M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z"/>'
};
const NAMES = { whatsapp: "WhatsApp", facebook: "Facebook", linkedin: "LinkedIn", x: "X", pinterest: "Pinterest", email: "Email", copy: "Copy link", native: "More" };
function shareBar(label) {
  const kinds = ["whatsapp", "facebook", "linkedin", "x", "pinterest", "email", "copy"].concat(navigator.share ? ["native"] : []);
  return '<div class="share-bar"><span class="share-lbl">' + label + "</span>" + kinds.map((k) =>
    '<button type="button" class="share-btn s-' + k + '" data-share="' + k + '" title="Share on ' + NAMES[k] + '" aria-label="' + (k === "copy" ? "Copy link" : "Share on " + NAMES[k]) + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + "</svg></button>").join("") + "</div>";
}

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
  const seo = applySeo(p);
  initComments(p);
  const x = seo.extra;
  const meta = [];
  if (p.authorName) meta.push("By " + esc(p.authorName));
  if (p.dateLabel) meta.push('<time datetime="' + esc(p.dateISO || "") + '">' + esc(p.dateLabel) + "</time>");
  const mins = (x.readMins || p.minutesToRead);
  if (mins) meta.push(esc(mins) + " min read");
  const f = x.fi || {};
  const fi = (f.headline || f.sub || f.text || f.cta) ? '<div class="fi-text">' + (f.headline ? '<h2>' + esc(f.headline) + '</h2>' : "") + (f.sub ? '<p class="fi-sub">' + esc(f.sub) + '</p>' : "") + (f.text ? '<p>' + esc(f.text) + '</p>' : "") + (f.cta ? '<a class="btn btn-gold" href="' + esc(f.ctaUrl || "/index.html#enquire") + '">' + esc(f.cta) + ' &rarr;</a>' : "") + '</div>' : "";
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
    shareBar("Share") +
    (p.coverUrl ? '<div class="hero-img' + (fi ? " fi-banner" : "") + '"><img src="' + esc(p.coverUrl) + '" alt="' + esc(p.coverAlt || "") + '">' + fi + "</div>" : "") +
    '<div class="prose">' + body + "</div>" +
    (tags ? '<div class="post-tags">' + tags + "</div>" : "") +
    shareBar("Share this article") +
    '<button class="btn btn-ghost like" data-like aria-pressed="' + !!s.isLiked + '"' + (s.liking ? " disabled" : "") + ">" + likeLabel + "</button>" +
    (related ? '<div class="related"><h2>Keep reading</h2><div class="posts">' + related + "</div></div>" : "");
}
// Per-article SEO: title, description, keywords, Open Graph, Twitter, canonical and JSON-LD from the admin panel's fields
function setMeta(attr, key, content) {
  if (!content) return;
  let m = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!m) { m = document.createElement("meta"); m.setAttribute(attr, key); document.head.appendChild(m); }
  m.setAttribute("content", content);
}
function applySeo(p) {
  const tags = (p.seoData?.tags || []).filter((t) => !t.disabled);
  const get = (k, v) => tags.find((t) => t.type === "meta" && t.props?.[k] === v)?.props?.content || "";
  let extra = {};
  try { extra = JSON.parse(get("name", "rs-extra") || "{}"); } catch {}
  const title = p.seoTitle || p.title, desc = p.seoDescription || "";
  const url = location.origin + "/post.html?slug=" + encodeURIComponent(p.slug || slug);
  const img = get("property", "og:image") || p.coverUrl || "";
  document.title = title + " | Rajesh Salipalli";
  setMeta("name", "description", desc);
  setMeta("name", "keywords", get("name", "keywords"));
  setMeta("property", "og:title", get("property", "og:title") || title);
  setMeta("property", "og:description", get("property", "og:description") || desc);
  setMeta("property", "og:type", get("property", "og:type") || "article");
  setMeta("property", "og:url", url);
  setMeta("property", "og:image", img);
  setMeta("property", "og:image:alt", p.coverAlt || title);
  setMeta("name", "twitter:card", get("name", "twitter:card") || "summary_large_image");
  setMeta("name", "twitter:title", get("property", "og:title") || title);
  setMeta("name", "twitter:description", get("property", "og:description") || desc);
  setMeta("name", "twitter:image", img);
  let c = document.head.querySelector('link[rel="canonical"]');
  if (!c) { c = document.createElement("link"); c.rel = "canonical"; document.head.appendChild(c); }
  c.href = url;
  if (!document.getElementById("ld-post")) {
    const ld = document.createElement("script"); ld.type = "application/ld+json"; ld.id = "ld-post";
    ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "BlogPosting", headline: title, description: desc, image: img || undefined,
      datePublished: p.dateISO || undefined, dateModified: p.updatedISO || p.dateISO || undefined, mainEntityOfPage: url,
      keywords: (p.seoData?.settings?.keywords || []).map((k) => k.term).join(", ") || undefined, audience: extra.audience ? { "@type": "Audience", audienceType: extra.audience } : undefined,
      timeRequired: (extra.readMins || p.minutesToRead) ? "PT" + (extra.readMins || p.minutesToRead) + "M" : undefined,
      author: { "@type": "Person", name: p.authorName || "Rajesh Salipalli", url: location.origin + "/about.html" } });
    document.head.appendChild(ld);
  }
  return { extra };
}
store.subscribe(render);
render(store.getState());
store.start();
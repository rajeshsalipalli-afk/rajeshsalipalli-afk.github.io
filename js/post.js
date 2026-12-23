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
  const seo = applySeo(p);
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
    (p.coverUrl ? '<div class="hero-img' + (fi ? " fi-banner" : "") + '"><img src="' + esc(p.coverUrl) + '" alt="' + esc(p.coverAlt || "") + '">' + fi + "</div>" : "") +
    '<div class="prose">' + body + "</div>" +
    (tags ? '<div class="post-tags">' + tags + "</div>" : "") +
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
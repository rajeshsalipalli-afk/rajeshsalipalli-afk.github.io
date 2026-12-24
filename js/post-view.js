// Article markup and SEO values shared by the live pages and by scripts/build-seo.mjs (no browser APIs here)
import { STATIC_POSTS } from "./static-posts.js";

export const SITE = "https://rajeshsalipalli-afk.github.io";
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Articles with a pre-built page live at /blog/<slug>/; newer ones use post.html until the next build
export const postPath = (slug) => STATIC_POSTS.includes(slug) ? "/blog/" + slug + "/" : "/post.html?slug=" + encodeURIComponent(slug);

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
function shareBar(label, nativeShare) {
  const kinds = ["whatsapp", "facebook", "linkedin", "x", "pinterest", "email", "copy"].concat(nativeShare ? ["native"] : []);
  return '<div class="share-bar"><span class="share-lbl">' + label + "</span>" + kinds.map((k) =>
    '<button type="button" class="share-btn s-' + k + '" data-share="' + k + '" title="Share on ' + NAMES[k] + '" aria-label="' + (k === "copy" ? "Copy link" : "Share on " + NAMES[k]) + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k] + "</svg></button>").join("") + "</div>";
}


export function postCard(p) {
  const href = postPath(p.slug);
  const cover = p.coverUrl
    ? '<img src="' + esc(p.coverUrl) + '" alt="' + esc(p.coverAlt || "") + '" loading="lazy">'
    : "<span>" + esc(p.title) + "</span>";
  const meta = [];
  if (p.dateLabel) meta.push('<time datetime="' + esc(p.dateISO || "") + '">' + esc(p.dateLabel) + "</time>");
  if (p.minutesToRead) meta.push(esc(p.minutesToRead) + " min read");
  if (p.authorName) meta.push(esc(p.authorName));
  return '<a class="card post-card" href="' + esc(href) + '"><div class="cover">' + cover + '</div><div class="body">' +
    '<div class="meta">' + meta.join(" &middot; ") + "</div><h3>" + esc(p.title) + "</h3>" +
    (p.excerpt ? "<p>" + esc(p.excerpt) + "</p>" : "") + '<span class="more">Read article &rarr;</span></div></a>';
}

export function postSeo(p) {
  const tags = (p.seoData?.tags || []).filter((t) => !t.disabled);
  const get = (k, v) => tags.find((t) => t.type === "meta" && t.props?.[k] === v)?.props?.content || "";
  let extra = {};
  try { extra = JSON.parse(get("name", "rs-extra") || "{}"); } catch {}
  const title = p.seoTitle || p.title, desc = p.seoDescription || p.excerpt || "";
  // a 1200x630 JPEG: WhatsApp and others skip preview images that are too heavy
  const raw = get("property", "og:image") || p.coverUrl || "";
  const media = raw.match(/^https:\/\/static\.wixstatic\.com\/media\/[^/?#]+/);
  const image = media ? media[0] + "/v1/fill/w_1200,h_630,al_c,q_85/share.jpg" : raw || SITE + "/og-banner.jpg";
  const url = SITE + postPath(p.slug);
  const mins = extra.readMins || p.minutesToRead;
  const ogTitle = get("property", "og:title") || title, ogDesc = get("property", "og:description") || desc;
  const jsonLd = { "@context": "https://schema.org", "@graph": [
    { "@type": "BlogPosting", "@id": url + "#article", headline: title, description: desc, image: [image],
      datePublished: p.dateISO || undefined, dateModified: p.updatedISO || p.dateISO || undefined, mainEntityOfPage: url, inLanguage: "en-IN",
      keywords: (p.seoData?.settings?.keywords || []).map((k) => k.term).join(", ") || undefined,
      audience: extra.audience ? { "@type": "Audience", audienceType: extra.audience } : undefined,
      timeRequired: mins ? "PT" + mins + "M" : undefined,
      author: { "@type": "Person", "@id": SITE + "/#person", name: p.authorName || "Rajesh Salipalli", url: SITE + "/about.html" },
      publisher: { "@type": "Person", "@id": SITE + "/#person", name: "Rajesh Salipalli", url: SITE + "/" } },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Blog", item: SITE + "/blog.html" },
      { "@type": "ListItem", position: 3, name: p.title, item: url } ] } ] };
  const metas = [
    ["name", "description", desc], ["name", "keywords", get("name", "keywords")],
    ["property", "og:type", "article"], ["property", "og:title", ogTitle], ["property", "og:description", ogDesc], ["property", "og:url", url],
    ["property", "og:image", image], ["property", "og:image:alt", p.coverAlt || title],
    ["property", "article:published_time", p.dateISO], ["property", "article:modified_time", p.updatedISO || p.dateISO],
    ["name", "twitter:card", get("name", "twitter:card") || "summary_large_image"], ["name", "twitter:title", ogTitle], ["name", "twitter:description", ogDesc],
    ["name", "twitter:image", image], ["name", "twitter:image:alt", p.coverAlt || title]
  ].filter((m) => m[2]);
  return { extra, title: title + " | Rajesh Salipalli", url, image, metas, jsonLd };
}

export function postHtml(s, { nativeShare = false } = {}) {
  const p = s.post;
  const x = postSeo(p).extra;
  const bar = (label) => shareBar(label, nativeShare);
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
    '<a class="card post-card" href="' + esc(postPath(r.slug)) + '"><div class="body"><h3>' + esc(r.title) + "</h3>" +
    (r.dateLabel ? '<div class="meta">' + esc(r.dateLabel) + "</div>" : "") + '<span class="more">Read &rarr;</span></div></a>').join("");
  return (
    '<a class="back" href="/blog.html">&larr; All articles</a>' +
    (cats ? '<div class="eyebrow" style="margin-top:22px">' + cats + "</div>" : "") +
    "<h1>" + esc(p.title) + "</h1>" +
    '<div class="meta">' + meta.join(" &middot; ") + "</div>" +
    bar("Share") +
    (p.coverUrl ? '<div class="hero-img' + (fi ? " fi-banner" : "") + '"><img src="' + esc(p.coverUrl) + '" alt="' + esc(p.coverAlt || "") + '">' + fi + "</div>" : "") +
    '<div class="prose">' + body + "</div>" +
    (tags ? '<div class="post-tags">' + tags + "</div>" : "") +
    bar("Share this article") +
    '<button class="btn btn-ghost like" data-like aria-pressed="' + !!s.isLiked + '"' + (s.liking ? " disabled" : "") + ">" + likeLabel + "</button>" +
    (related ? '<div class="related"><h2>Keep reading</h2><div class="posts">' + related + "</div></div>" : ""));
}

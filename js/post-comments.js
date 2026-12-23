// Reader comments on blog articles.
// New comments go to a private, spam-filtered Wix form ("Blog Comment"); the owner approves them
// in the admin panel, which copies approved ones to the public BlogComments collection shown here.
import { wixRequest } from "/js/wix/client.js";

const FORM_ID = "30263877-2c5c-49ff-a718-1c07b5635b70";
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dateOf = (v) => { const d = new Date(v?.$date || v || ""); return isNaN(d) ? "" : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); };
const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
let started = false;

export function initComments(post) {
  const box = document.getElementById("comments");
  if (!box || started || !post?.id) return;
  started = true;
  box.innerHTML =
    '<h2 class="c-head">Comments <span class="c-count"></span></h2>' +
    '<div class="c-list"><p class="muted">Loading comments…</p></div>' +
    '<form class="c-form card" novalidate>' +
      '<h3>Leave a comment</h3>' +
      '<div class="c-row"><label><span>Your name *</span><input name="name" maxlength="60" required autocomplete="name"></label>' +
      '<label><span>Email <small>(optional, never shown)</small></span><input name="email" type="email" maxlength="120" autocomplete="email"></label></div>' +
      '<label>Comment *<textarea name="comment" rows="4" maxlength="2000" required placeholder="Share your thoughts or ask a question"></textarea></label>' +
      '<input name="website" class="c-hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="c-foot"><button class="btn btn-gold" type="submit">Post comment</button><span class="c-msg" role="status"></span></div>' +
    "</form>";
  load(box, post.id);
  const form = box.querySelector(".c-form"), msg = form.querySelector(".c-msg"), btn = form.querySelector("button");
  const say = (t, ok) => { msg.textContent = t; msg.className = "c-msg " + (ok ? "ok" : "err"); };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = new FormData(form), name = (d.get("name") || "").trim(), email = (d.get("email") || "").trim(), comment = (d.get("comment") || "").trim();
    if (d.get("website")) return; // bots fill the hidden field
    if (!name || !comment) return say("Please add your name and a comment.", false);
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return say("That email doesn't look right. You can also leave it empty.", false);
    const values = { name, comment, post_id: post.id, post_title: post.title || "" };
    if (email) values.email = email;
    btn.disabled = true; say("Sending…", true);
    try {
      await wixRequest("/form-submission-service/v4/submissions", { body: { submission: { formId: FORM_ID, submissions: values } } });
      form.reset();
      say("Thank you! Your comment will appear here once it's approved.", true);
    } catch (err) {
      console.error(err);
      say("Couldn't send your comment just now. Please try again in a minute.", false);
    } finally { btn.disabled = false; }
  });
}

async function load(box, postId) {
  const list = box.querySelector(".c-list"), count = box.querySelector(".c-count");
  try {
    const r = await wixRequest("/wix-data/v2/items/query", { body: { dataCollectionId: "BlogComments", query: { filter: { postId }, sort: [{ fieldName: "commentDate", order: "ASC" }], paging: { limit: 100 } } } });
    const items = (r.dataItems || []).map((i) => i.data || {});
    count.textContent = items.length ? "(" + items.length + ")" : "";
    list.innerHTML = items.length ? items.map((c) =>
      '<div class="c-item"><div class="c-av" aria-hidden="true">' + esc(initials(c.name)) + '</div><div class="c-body"><div class="c-meta"><b>' + esc(c.name) + "</b>" +
      (dateOf(c.commentDate) ? "<span>" + esc(dateOf(c.commentDate)) + "</span>" : "") + "</div><p>" + esc(c.comment).replace(/\n/g, "<br>") + "</p>" +
      (c.reply ? '<div class="c-reply"><b>Rajesh Salipalli</b><p>' + esc(c.reply).replace(/\n/g, "<br>") + "</p></div>" : "") + "</div></div>").join("")
      : '<p class="muted">No comments yet. Be the first to share your thoughts.</p>';
  } catch (e) {
    console.error(e);
    list.innerHTML = '<p class="muted">Comments couldn\'t load right now.</p>';
  }
}

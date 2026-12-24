import { postPath } from "/js/post-view.js";
// Admin panel for Rajesh Salipalli's site.
// Every action runs as the site owner through Wix's OAuth client-credentials flow.
// The client secret never ships in this file: the owner pastes it once per device,
// and it is kept in this browser only, encrypted with the owner's PIN (AES-GCM + PBKDF2).

const CLIENT_ID = "8d8d19b7-dff6-41e0-af2a-b74f9b4e8a10";
const SITE_ID = "0cfc4f9d-ac6d-4f45-9c9b-3230c319b30f";
const FORM_ID = "f8e1f202-51ba-4698-becf-96aeb5ebce4c";
const API = "https://www.wixapis.com";
const PUBLIC_SITE = "https://rajeshsalipalli-afk.github.io";
const VAULT_KEY = "rs-admin-vault-v1";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDate = (d) => d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 3800); }
function setMsg(el, t, ok = true) { el.textContent = t; el.className = "msg " + (ok ? "ok" : "err"); }
function ask(text) { const d = $("#confirmDlg"); $("#confirmText").textContent = text; d.showModal(); return new Promise((r) => d.addEventListener("close", () => r(d.returnValue === "yes"), { once: true })); }

/* ---------------- vault (secret encrypted with PIN) ---------------- */
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u8) => btoa(String.fromCharCode(...new Uint8Array(u8)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function deriveKey(pin, salt) {
  const base = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 250000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function saveVault(secret, pin) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pin, salt);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(secret));
  localStorage.setItem(VAULT_KEY, JSON.stringify({ s: b64(salt), i: b64(iv), c: b64(ct) }));
}
async function openVault(pin) {
  const v = JSON.parse(localStorage.getItem(VAULT_KEY) || "null");
  if (!v) throw new Error("No saved secret on this device.");
  const key = await deriveKey(pin, unb64(v.s));
  try { return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(v.i) }, key, unb64(v.c))); }
  catch { throw new Error("Wrong PIN."); }
}

/* ---------------- auth + API ---------------- */
let SECRET = null, TOKEN = null, TOKEN_EXP = 0;
async function token() {
  if (TOKEN && Date.now() < TOKEN_EXP - 60000) return TOKEN;
  const r = await fetch(API + "/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grant_type: "client_credentials", client_id: CLIENT_ID, client_secret: SECRET })
  });
  if (!r.ok) throw new Error(r.status === 401 || r.status === 400 ? "Wix rejected the client secret. Generate a new one in Headless Settings and try again." : "Wix sign-in failed (" + r.status + ").");
  const j = await r.json();
  TOKEN = j.access_token; TOKEN_EXP = Date.now() + (j.expires_in || 14400) * 1000;
  return TOKEN;
}
async function api(path, { method = "GET", body, query } = {}) {
  const url = new URL(path, API);
  for (const [k, v] of Object.entries(query || {})) for (const x of [].concat(v)) url.searchParams.append(k, String(x));
  const r = await fetch(url, { method, headers: { Authorization: await token(), "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) {
    let m = ""; try { const j = await r.json(); m = j.message || j.details?.applicationError?.description || j.details?.applicationError?.code || ""; } catch {}
    const e = new Error(m || method + " " + url.pathname + " failed (" + r.status + ")"); e.status = r.status; throw e;
  }
  return r.status === 204 ? null : r.json();
}

/* ---------------- lock screen ---------------- */
function showLock() {
  $("#app").classList.add("hidden"); $("#lock").classList.remove("hidden");
  const has = !!localStorage.getItem(VAULT_KEY);
  $("#setupForm").classList.toggle("hidden", has); $("#pinForm").classList.toggle("hidden", !has);
  (has ? $("#pinForm input") : $("#setupForm input")).focus();
}
async function unlock(secret) {
  SECRET = secret; TOKEN = null;
  await token(); // proves the secret works before showing anything
  $("#lock").classList.add("hidden"); $("#app").classList.remove("hidden");
  $$("#lock input").forEach((i) => (i.value = ""));
  boot();
}
$("#setupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target), msg = $("#lockMsg");
  if (f.get("pin") !== f.get("pin2")) return setMsg(msg, "The two PINs don't match.", false);
  setMsg(msg, "Checking with Wix…");
  try { await unlock(f.get("secret").trim()); await saveVault(SECRET, f.get("pin")); setMsg(msg, ""); }
  catch (err) { SECRET = null; setMsg(msg, err.message, false); }
});
$("#pinForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#lockMsg"); setMsg(msg, "Unlocking…");
  try { await unlock(await openVault(new FormData(e.target).get("pin"))); setMsg(msg, ""); }
  catch (err) { SECRET = null; setMsg(msg, err.message, false); }
});
$("#forgetBtn").addEventListener("click", async () => { if (await ask("Remove the saved secret from this device? You'll need to paste it again next time.")) { localStorage.removeItem(VAULT_KEY); showLock(); } });
$("#lockBtn").addEventListener("click", () => { SECRET = null; TOKEN = null; showLock(); });
let idle; const resetIdle = () => { clearTimeout(idle); idle = setTimeout(() => { if (SECRET) { SECRET = null; TOKEN = null; showLock(); toast("Locked after 30 minutes of inactivity."); } }, 30 * 60000); };
["click", "keydown"].forEach((ev) => addEventListener(ev, resetIdle));

/* ---------------- tabs ---------------- */
const loaded = {};
function openTab(name) {
  $$(".tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
  $$(".tab").forEach((t) => t.classList.toggle("hidden", t.id !== "tab-" + name));
  if (!loaded[name]) { loaded[name] = true; ({ blog: initBlog, email: initEmail, social: initSocial, enq: initEnq, com: initCom })[name](); }
  location.hash = name;
}
$$(".tabs button").forEach((b) => b.addEventListener("click", () => openTab(b.dataset.tab)));
function boot() {
  Object.keys(loaded).forEach((k) => delete loaded[k]);
  resetIdle();
  const want = location.hash.slice(1);
  openTab(["blog", "email", "social", "enq"].includes(want) ? want : "blog");
  loadEnquiries(true).catch(() => {}); // badge count
  loadCom().catch(() => {}); // comments badge
}

/* ---------------- text helpers (simple markdown) ---------------- */
function inlineToHtml(t) {
  return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" style="color:#c8900a">$1</a>');
}
function blocks(text) {
  const out = []; let para = [], list = null;
  const flushP = () => { if (para.length) { out.push({ t: "p", text: para.join(" ") }); para = []; } };
  let table = null, box = null;
  const flushL = () => { if (list) { out.push({ t: "ul", items: list }); list = null; } };
  const flushT = () => { if (table) { if (table.length) out.push({ t: "table", rows: table }); table = null; } };
  const flushB = () => { if (box) { out.push({ t: "box", text: box.join(" ") }); box = null; } };
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line) { flushP(); flushL(); flushT(); flushB(); continue; }
    let m;
    if (line.startsWith("|")) { // | cell | cell |  (from Excel / pasted tables)
      flushP(); flushL(); flushB(); table ||= [];
      if (/^\|[\s:|-]*-[\s:|-]*$/.test(line)) continue; // |---|---| separator row
      table.push(line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()));
      continue;
    }
    flushT();
    if ((m = line.match(/^>\s?(.*)/))) { flushP(); flushL(); (box ||= []).push(m[1]); continue; } // > highlighted box
    flushB();
    if ((m = line.match(/^(#{2,3})\s+(.*)/))) { flushP(); flushL(); out.push({ t: "h", level: m[1].length, text: m[2] }); }
    else if ((m = line.match(/^[-*•]\s+(.*)/))) { flushP(); (list ||= []).push(m[1]); }
    else { flushL(); para.push(line); }
  }
  flushP(); flushL(); flushT(); flushB();
  for (const b of out) if (b.t === "table") { const n = Math.max(...b.rows.map((r) => r.length)); b.rows = b.rows.map((r) => r.concat(Array(n - r.length).fill(""))); }
  return out;
}
function textNodes(t) { // **bold** and [link](url) -> Ricos TEXT nodes
  const nodes = []; const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:[^)\s]+)\)/g; let last = 0, m;
  const push = (text, decorations = []) => text && nodes.push({ type: "TEXT", id: "", nodes: [], textData: { text, decorations } });
  while ((m = re.exec(t))) {
    push(t.slice(last, m.index));
    if (m[1]) push(m[1], [{ type: "BOLD", fontWeightValue: 700 }]);
    else push(m[2], [{ type: "LINK", linkData: { link: { url: m[3], target: "BLANK" } } }]);
    last = re.lastIndex;
  }
  push(t.slice(last)); return nodes.length ? nodes : [{ type: "TEXT", id: "", nodes: [], textData: { text: "", decorations: [] } }];
}
const para = (t) => ({ type: "PARAGRAPH", id: "", nodes: textNodes(t), paragraphData: {} });
function ricosTable(rows) {
  const cols = rows[0].length;
  return { type: "TABLE", id: "", tableData: { rowHeader: rows.length > 1, columnHeader: false,
      dimensions: { colsWidthRatio: Array(cols).fill(10), rowsHeight: rows.map(() => 47), colsMinWidth: Array(cols).fill(120) } },
    nodes: rows.map((r, i) => ({ type: "TABLE_ROW", id: "", nodes: r.map((c) => ({ type: "TABLE_CELL", id: "",
      tableCellData: { cellStyle: { verticalAlignment: "TOP", ...(i === 0 && rows.length > 1 ? { backgroundColor: "#021945" } : {}) } },
      nodes: [para(i === 0 && rows.length > 1 && c && !c.startsWith("**") ? "**" + c + "**" : c)] })) })) };
}
function toRicos(text) {
  return { nodes: blocks(text).map((b) => b.t === "p" ? para(b.text)
    : b.t === "table" ? ricosTable(b.rows)
    : b.t === "box" ? { type: "BLOCKQUOTE", id: "", nodes: [para(b.text)], blockquoteData: { indentation: 1 } }
    : b.t === "h" ? { type: "HEADING", id: "", nodes: textNodes(b.text), headingData: { level: b.level } }
    : { type: "BULLETED_LIST", id: "", nodes: b.items.map((i) => ({ type: "LIST_ITEM", id: "", nodes: [para(i)] })) }) };
}
function toHtml(text, pStyle = "") {
  return blocks(text).map((b) => b.t === "p" ? `<p style="${pStyle}">${inlineToHtml(b.text)}</p>`
    : b.t === "table" ? `<table role="presentation" cellpadding="8" cellspacing="0" style="width:100%;border-collapse:collapse;margin:14px 0;font:14px Arial,sans-serif">${b.rows.map((r, i) => `<tr>${r.map((c) => i === 0 && b.rows.length > 1
        ? `<th style="background:#021945;color:#fff;text-align:left;border:1px solid #021945">${inlineToHtml(c)}</th>`
        : `<td style="border:1px solid #d6dbe6;vertical-align:top${i % 2 === 0 ? ";background:#f5f7fb" : ""}">${inlineToHtml(c)}</td>`).join("")}</tr>`).join("")}</table>`
    : b.t === "box" ? `<div style="${pStyle};border-left:4px solid #c8900a;background:#fff8e6;padding:14px 18px;border-radius:8px;margin:14px 0">${inlineToHtml(b.text)}</div>`
    : b.t === "h" ? `<h${b.level} style="font-family:Arial,sans-serif;color:#021945;margin:22px 0 8px">${inlineToHtml(b.text)}</h${b.level}>`
    : `<ul style="${pStyle}">${b.items.map((i) => `<li>${inlineToHtml(i)}</li>`).join("")}</ul>`).join("\n");
}

/* ---------------- tables from Excel / pasted cells ---------------- */
const cellText = (c) => String(c ?? "").replace(/\s*\n\s*/g, " ").replace(/\|/g, "/").trim();
function rowsToPipe(rows) {
  rows = rows.map((r) => r.map(cellText));
  while (rows.length && rows.at(-1).every((c) => !c)) rows.pop();        // trailing empty rows
  rows = rows.filter((r, i) => i === 0 || r.some((c) => c));            // empty rows inside
  let n = Math.max(0, ...rows.map((r) => r.length));
  while (n > 0 && rows.every((r) => !r[n - 1])) n--;                    // empty right-hand columns
  if (!rows.length || !n) return "";
  return rows.map((r) => "| " + Array.from({ length: n }, (_, i) => r[i] || "").join(" | ") + " |").join("\n");
}
function insertBlock(ta, block) {
  const s = ta.selectionStart ?? ta.value.length, e = ta.selectionEnd ?? s, v = ta.value;
  const before = v.slice(0, s).replace(/\s*$/, ""), after = v.slice(e).replace(/^\s*/, "");
  ta.value = (before ? before + "\n\n" : "") + block + (after ? "\n\n" + after : "\n");
  const pos = (before ? before.length + 2 : 0) + block.length; ta.setSelectionRange(pos, pos); ta.focus();
  ta.dispatchEvent(new Event("input", { bubbles: true }));
}
/* Convert pasted HTML (Word, Google Docs, web pages, AI chats, Excel) into editor text,
   keeping tables, headings, lists, bold and links. */
function htmlToEditorText(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,style,meta,link,title,colgroup").forEach((n) => n.remove());
  const isBold = (el) => {
    const fw = (el.style?.fontWeight || "").toLowerCase();
    if (/^(b|strong)$/i.test(el.tagName)) return !(fw === "normal" || fw === "400");
    return fw === "bold" || Number(fw) >= 600;
  };
  const inline = (node) => {
    if (node.nodeType === 3) return node.nodeValue.replace(/\s+/g, " ");
    if (node.nodeType !== 1) return "";
    const tag = node.tagName.toLowerCase();
    if (tag === "br") return " ";
    let t = [...node.childNodes].map(inline).join("");
    if (tag === "a" && /^https?:/i.test(node.getAttribute("href") || "") && t.trim()) return "[" + t.trim() + "](" + node.getAttribute("href") + ")";
    if (isBold(node) && t.trim() && !/\*\*/.test(t)) return t.replace(/^(\s*)(.*?)(\s*)$/s, "$1**$2**$3");
    return t;
  };
  const clean = (t) => t.replace(/\s+/g, " ").replace(/\*\*\s*\*\*/g, "").trim();
  const out = []; let para = "";
  const flush = () => { const t = clean(para); if (t) out.push(t); para = ""; };
  const BLOCK = /^(p|div|section|article|main|header|footer|li|h[1-6]|blockquote|pre|td|th|tr|figure|figcaption)$/;
  const walk = (el) => {
    for (const n of el.childNodes) {
      if (n.nodeType !== 1) { para += inline(n); continue; }
      const tag = n.tagName.toLowerCase();
      if (tag === "table") {
        flush();
        const rows = [...n.rows].map((r) => [...r.cells].flatMap((c) => [clean(inline(c)).replace(/^\*\*(.*)\*\*$/, "$1"), ...Array(Math.max(0, (c.colSpan || 1) - 1)).fill("")]));
        const block = rowsToPipe(rows); if (block) out.push(block);
      } else if (/^h[1-6]$/.test(tag)) { flush(); const t = clean(inline(n)).replace(/^\*\*(.*)\*\*$/, "$1"); if (t) out.push((tag <= "h2" ? "## " : "### ") + t); }
      else if (tag === "ul" || tag === "ol") { flush(); const items = [...n.children].filter((c) => c.tagName === "LI").map((li) => "- " + clean(inline(li))).filter((x) => x.length > 2); if (items.length) out.push(items.join("\n")); }
      else if (tag === "blockquote") { flush(); const t = clean(inline(n)); if (t) out.push("> " + t); }
      else if (tag === "hr") flush();
      else if (BLOCK.test(tag) || n.querySelector?.("table,p,div,h1,h2,h3,h4,ul,ol,blockquote")) {
        if (n.querySelector?.("table,p,div,h1,h2,h3,h4,h5,h6,ul,ol,blockquote,li")) { flush(); walk(n); flush(); }
        else { flush(); para = inline(n); flush(); }
      } else para += inline(n);
    }
  };
  walk(doc.body); flush();
  return out.join("\n\n");
}
/* Plain text: runs of lines with tabs (Excel, Sheets) or 2+ columns of "  " become tables. */
function plainToEditorText(txt) {
  const lines = txt.replace(/\r/g, "").replace(/\n+$/, "").split("\n"), out = []; let run = [];
  const flushRun = () => { if (run.length > 1 || (run[0] && run[0].length > 2)) out.push(rowsToPipe(run)); else if (run.length) out.push(run[0].join(" ")); run = []; };
  for (const l of lines) {
    if (l.includes("\t")) { run.push(l.split("\t")); continue; }
    flushRun(); out.push(l);
  }
  flushRun();
  return out.join("\n").replace(/([^\n|])\n(\| )/g, "$1\n\n$2").replace(/(\|)\n([^\n|])/g, "$1\n\n$2");
}
document.addEventListener("paste", (e) => {
  const ta = e.target.closest?.('textarea[name="body"]'); if (!ta) return;
  const html = e.clipboardData.getData("text/html"), txt = e.clipboardData.getData("text/plain");
  let block = "";
  if (html && /<table/i.test(html)) block = htmlToEditorText(html);
  else if (txt && txt.includes("\t")) block = plainToEditorText(txt);
  if (!block) return;
  e.preventDefault(); insertBlock(ta, block);
  const n = (block.match(/(^|\n\n)\|/g) || []).length;
  const note = ta.closest("form").querySelector(".xl-note");
  if (note && n) note.textContent = `✓ ${n} table${n > 1 ? "s" : ""} found in what you pasted. Press Preview to see ${n > 1 ? "them" : "it"} as ${n > 1 ? "tables" : "a table"}.`;
});
/* live hint: how many tables and boxes the text has */
document.addEventListener("input", (e) => {
  const ta = e.target.closest?.('textarea[name="body"]'); if (!ta || e.inputType === undefined) return;
  const note = ta.closest("form").querySelector(".xl-note"); if (!note) return;
  const b = blocks(ta.value), t = b.filter((x) => x.t === "table").length, x = b.filter((x) => x.t === "box").length;
  if (t || x) note.textContent = "✓ " + [t && `${t} table${t > 1 ? "s" : ""}`, x && `${x} box${x > 1 ? "es" : ""}`].filter(Boolean).join(" and ") + " in the text. Press Preview to see how they look.";
});
let xlsxLib = null;
function loadXlsx() {
  return xlsxLib ||= new Promise((ok, bad) => {
    const sc = document.createElement("script"); sc.src = "/js/vendor/xlsx-0.18.5.full.min.js";
    sc.onload = () => ok(window.XLSX); sc.onerror = () => { xlsxLib = null; bad(new Error("Couldn't load the Excel reader. Check your internet and try again.")); };
    document.head.append(sc);
  });
}
async function excelToBlocks(file) {
  const XLSX = await loadXlsx();
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  const parts = [];
  for (const name of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: "", blankrows: false });
    const block = rowsToPipe(rows.slice(0, 300));
    if (block) parts.push({ name, block, cut: rows.length > 300 });
  }
  if (!parts.length) throw new Error("That file has no filled cells.");
  return { text: parts.map((p) => (parts.length > 1 ? "### " + p.name + "\n\n" : "") + p.block).join("\n\n"), cut: parts.some((p) => p.cut) };
}
document.addEventListener("change", async (e) => {
  const inp = e.target.closest?.(".xl-file"); if (!inp || !inp.files[0]) return;
  const ta = inp.closest("form").querySelector('textarea[name="body"]'), note = inp.closest(".xl-tools").querySelector(".xl-note");
  note.textContent = "Reading " + inp.files[0].name + "…";
  try {
    const { text, cut } = await excelToBlocks(inp.files[0]);
    insertBlock(ta, text);
    note.textContent = "Added as a table" + (cut ? " (first 300 rows)" : "") + ". Edit the cells in the text if you need to.";
  } catch (err) { note.textContent = err.message || "Couldn't read that file."; }
  inp.value = "";
});

/* ---------------- media (upload or import into Wix Media) ---------------- */
async function waitReady(file) {
  for (let i = 0; i < 12 && file.operationStatus === "PENDING"; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    try { file = (await api("/site-media/v1/files/" + encodeURIComponent(file.id))).file || file; } catch { break; }
  }
  return file;
}
async function mediaFromPicker(box) {
  if (box._media) return box._media;
  const f = box.querySelector(".img-file").files[0], url = box.querySelector(".img-url").value.trim();
  const want = box.dataset.for === "blogCover" ? slugify($("#blogForm").imgFilename.value) : "";
  let file = null;
  if (f) {
    const fname = want ? want + "." + ((f.name.split(".").pop() || "jpg").toLowerCase()) : f.name;
    const { uploadUrl } = await api("/site-media/v1/files/generate-upload-url", { method: "POST", body: { mimeType: f.type || "image/jpeg", fileName: fname } });
    const r = await fetch(uploadUrl + (uploadUrl.includes("?") ? "&" : "?") + "filename=" + encodeURIComponent(fname), { method: "PUT", headers: { "Content-Type": f.type || "image/jpeg" }, body: f });
    if (!r.ok) throw new Error("Image upload failed (" + r.status + ").");
    file = (await r.json()).file;
  } else if (url) {
    if (/static\.wixstatic\.com\/media\//.test(url)) {
      const id = url.split("/media/")[1].split("/")[0];
      return (box._media = { id, url: "https://static.wixstatic.com/media/" + id });
    }
    file = (await api("/site-media/v1/files/import", { method: "POST", body: { url, mediaType: "IMAGE", displayName: want ? want + ".jpg" : (url.split("/").pop().split("?")[0] || "image.jpg") } })).file;
  } else return null;
  file = await waitReady(file);
  return (box._media = { id: file.id, url: file.url || "https://static.wixstatic.com/media/" + file.id });
}
$$(".img-pick").forEach((box) => {
  const prev = box.querySelector(".img-prev");
  const show = (src) => { prev.src = src || ""; prev.classList.toggle("hidden", !src); };
  box.querySelector(".img-file").addEventListener("change", (e) => { box._media = null; const f = e.target.files[0]; box.querySelector(".img-url").value = ""; show(f ? URL.createObjectURL(f) : ""); });
  box.querySelector(".img-url").addEventListener("input", (e) => { box._media = null; box.querySelector(".img-file").value = ""; show(e.target.value.trim()); });
  box._reset = () => { box._media = null; box.querySelector(".img-file").value = ""; box.querySelector(".img-url").value = ""; show(""); };
});
const pick = (name) => $(`.img-pick[data-for="${name}"]`);

/* ================= BLOG ================= */
let MEMBER_ID = null;
async function initBlog() {
  try {
    const [cats, mem] = await Promise.all([api("/blog/v3/categories", { query: { "paging.limit": 100 } }), api("/members/v1/members", { query: { fieldsets: "PUBLIC", "paging.limit": 50 } })]);
    const sel = $("#blogForm select[name=category]");
    (cats.categories || []).forEach((c) => sel.insertAdjacentHTML("beforeend", `<option value="${esc(c.id)}">${esc(c.label)}</option>`));
    const members = mem.members || [];
    MEMBER_ID = members[0]?.id || null;
    $("#blogForm select[name=author]").innerHTML = members.map((m) => `<option value="${esc(m.id)}">${esc(m.profile?.nickname || m.profile?.slug || "Member")}</option>`).join("") || '<option value="">No authors found</option>';
  } catch (e) { setMsg($("#blogMsg"), "Couldn't load blog settings: " + e.message, false); }
  loadPosts();
}
async function loadPosts() {
  const ul = $("#blogList"); ul.innerHTML = '<li class="muted">Loading…</li>';
  try {
    const [live, drafts] = await Promise.all([
      api("/blog/v3/posts/query", { method: "POST", body: { query: { sort: [{ fieldName: "firstPublishedDate", order: "DESC" }], paging: { limit: 30 } } } }),
      api("/blog/v3/draft-posts/query", { method: "POST", body: { query: {} } })
    ]);
    const rows = [
      ...(drafts.draftPosts || []).filter((d) => d.status !== "PUBLISHED").map((d) => ({ id: d.id, title: d.title || "(untitled)", date: d.editedDate, draft: true, memberId: d.memberId })),
      ...(live.posts || []).map((p) => ({ id: p.id, title: p.title, date: p.firstPublishedDate, slug: p.slug }))
    ];
    ul.innerHTML = rows.length ? rows.map((r) => `<li><div><b>${esc(r.title)}</b><small>${r.draft ? "Draft, edited " : "Published "}${fmtDate(r.date)}</small></div><div class="acts">${r.draft
      ? `<span class="tag draft">Draft</span><button class="btn ghost sm" data-pub="${esc(r.id)}" data-mem="${esc(r.memberId || "")}">Publish</button>`
      : `<span class="tag live">Live</span><a class="btn ghost sm" target="_blank" rel="noopener" href="/post.html?slug=${encodeURIComponent(r.slug)}">View</a><button class="btn ghost sm" data-share="${esc(r.title)}" data-slug="${esc(r.slug)}">Share</button>`}<button class="btn ghost sm" data-edit="${esc(r.id)}">Edit</button><button class="btn ghost sm danger" data-del="${esc(r.id)}" data-live="${r.draft ? "" : "1"}" data-title="${esc(r.title)}">Delete</button></div></li>`).join("")
      : '<li class="muted">No articles yet.</li>';
  } catch (e) { ul.innerHTML = `<li class="muted">Couldn't load articles: ${esc(e.message)}</li>`; }
}
$("#blogList").addEventListener("click", async (e) => {
  const pub = e.target.closest("[data-pub]"), share = e.target.closest("[data-share]");
  const edit = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");
  if (edit) { edit.disabled = true; try { await startEdit(edit.dataset.edit); } catch (err) { toast("Couldn't open the article: " + err.message); } finally { edit.disabled = false; } }
  if (del) {
    const live = !!del.dataset.live;
    if (!(await ask(`Delete "${del.dataset.title}"?${live ? " It will be taken off your blog." : ""} It goes to the Wix blog trash, where you can restore it for a while.`))) return;
    del.disabled = true;
    try {
      if (live) await api("/blog/v3/draft-posts/" + del.dataset.del, { method: "PATCH", body: { draftPost: { id: del.dataset.del }, action: "UPDATE_REVERT_TO_DRAFT" } });
      await api("/blog/v3/draft-posts/" + del.dataset.del, { method: "DELETE", query: { permanent: "false" } });
      if (EDIT && EDIT.id === del.dataset.del) cancelEdit();
      toast("Deleted."); setTimeout(loadPosts, 1500);
    } catch (err) { toast("Delete failed: " + err.message); del.disabled = false; }
  }
  if (pub) {
    if (!(await ask("Publish this draft on your blog now?"))) return;
    pub.disabled = true;
    try { await api("/blog/v3/draft-posts/" + pub.dataset.pub, { method: "PATCH", body: { draftPost: { id: pub.dataset.pub, memberId: pub.dataset.mem || MEMBER_ID }, action: "UPDATE_PUBLISH" } }); toast("Published."); setTimeout(loadPosts, 2500); }
    catch (err) { toast("Publish failed: " + err.message); pub.disabled = false; }
  }
  if (share) {
    const f = $("#socialForm");
    openTab("social");
    f.caption.value = "New on the blog: " + share.dataset.share;
    f.link.value = PUBLIC_SITE + postPath(share.dataset.slug);
    toast("Post text and link added. Add an image and press Post.");
  }
});
$("#blogRefresh").addEventListener("click", loadPosts);
/* ---- SEO helpers ---- */
const slugify = (t) => String(t || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const wordCount = (t) => (String(t).match(/\S+/g) || []).length;
let slugTouched = false;
function seoRefresh() {
  const f = $("#blogForm");
  if (!slugTouched) f.slug.value = slugify(f.title.value);
  $$(".count", f).forEach((c) => { const n = f[c.dataset.for].value.length, max = +c.dataset.max; c.textContent = `${n} / ${max}`; c.classList.toggle("over", n > max); });
  const mins = Math.max(1, Math.round(wordCount(f.body.value) / 200));
  f.readMins.placeholder = `auto: ${mins} min`;
  const kw = f.focusKw.value.trim().toLowerCase();
  const title = (f.metaTitle.value || f.title.value).toLowerCase(), desc = f.metaDesc.value.toLowerCase();
  const first = (blocks(f.body.value).find((b) => b.t === "p")?.text || "").toLowerCase();
  const prev = pick("blogCover").querySelector(".img-prev");
  const checks = [];
  const add = (ok, t) => checks.push(`<span class="${ok ? "ok" : "warn"}">${ok ? "&#10003;" : "&#9888;"} ${t}</span>`);
  if (kw) {
    add(title.includes(kw), "Focus keyword in meta title");
    add(desc.includes(kw), "Focus keyword in meta description");
    add(f.slug.value.includes(slugify(kw)), "Focus keyword in URL slug");
    add(first.includes(kw), "Focus keyword in first paragraph");
  } else add(false, "Add a focus keyword");
  add(title.length >= 30 && title.length <= 60, `Meta title length ${title.length} (best 30 to 60)`);
  add(desc.length >= 120 && desc.length <= 160, `Meta description length ${desc.length} (best 120 to 160)`);
  if (!prev.classList.contains("hidden")) {
    add(!!f.imgAlt.value.trim(), "Featured image alt text");
    if (prev.naturalWidth) add(prev.naturalWidth >= 1200 && Math.abs(prev.naturalWidth / prev.naturalHeight - 1200 / 630) < 0.08, `Image size ${prev.naturalWidth} &times; ${prev.naturalHeight} (recommended 1200 &times; 630)`);
  }
  add(wordCount(f.body.value) >= 600, `${wordCount(f.body.value)} words (600+ ranks better)`);
  $("#seoCheck").innerHTML = checks.join("<br>");
}
$("#blogForm").addEventListener("input", (e) => { if (e.target.name === "slug") slugTouched = !!e.target.value; seoRefresh(); });
pick("blogCover").querySelector(".img-prev").addEventListener("load", seoRefresh);
seoRefresh();
/* ---- edit existing articles ---- */
let EDIT = null; // { id, live, bodyOrig, media }
function ricosInline(nodes) {
  return (nodes || []).map((n) => {
    if (n.type !== "TEXT") return ricosInline(n.nodes);
    let t = n.textData?.text || "";
    const decs = n.textData?.decorations || [];
    const link = decs.find((d) => d.type === "LINK")?.linkData?.link?.url;
    if (decs.some((d) => d.type === "BOLD") && t.trim()) t = "**" + t + "**";
    if (link) t = "[" + t + "](" + link + ")";
    return t;
  }).join("");
}
function ricosToText(rc) {
  const out = []; let unsupported = 0;
  for (const n of rc?.nodes || []) {
    if (n.type === "PARAGRAPH") { const t = ricosInline(n.nodes).trim(); if (t) out.push(t); }
    else if (n.type === "HEADING") out.push((n.headingData?.level >= 3 ? "### " : "## ") + ricosInline(n.nodes).trim());
    else if (n.type === "BULLETED_LIST" || n.type === "ORDERED_LIST") out.push((n.nodes || []).map((li) => "- " + ricosInline(li.nodes).trim()).join("\n"));
    else if (n.type === "TABLE") out.push((n.nodes || []).map((r) => "| " + (r.nodes || []).map((c) => cellText(ricosInline(c.nodes).trim().replace(/^\*\*(.*)\*\*$/, "$1"))).join(" | ") + " |").join("\n"));
    else if (n.type === "BLOCKQUOTE") out.push("> " + ricosInline(n.nodes).trim());
    else unsupported++;
  }
  return { text: out.join("\n\n"), unsupported };
}
async function startEdit(id) {
  const d = (await api("/blog/v3/draft-posts/" + id, { query: { fieldsets: ["RICH_CONTENT", "URL"] } })).draftPost;
  const f = $("#blogForm");
  cancelEdit(true);
  const { text, unsupported } = ricosToText(d.richContent);
  const tags = (d.seoData?.tags || []).filter((t) => !t.disabled);
  const metaOf = (k, v) => tags.find((t) => t.type === "meta" && t.props?.[k] === v)?.props?.content || "";
  let extra = {}; try { extra = JSON.parse(metaOf("name", "rs-extra") || "{}"); } catch {}
  const kws = d.seoData?.settings?.keywords || [];
  let tagLabels = "";
  if (d.tagIds?.length) { try { tagLabels = ((await api("/blog/v3/tags/query", { method: "POST", body: { query: { filter: { id: { $in: d.tagIds } }, paging: { limit: 100 } } } })).tags || []).map((t) => t.label).join(", "); } catch {} }
  const set = (k, v) => { if (f[k]) f[k].value = v ?? ""; };
  set("title", d.title); set("excerpt", d.excerpt); set("body", text);
  set("category", d.categoryIds?.[0] || ""); set("tags", tagLabels);
  set("metaTitle", tags.find((t) => t.type === "title")?.children || ""); set("metaDesc", metaOf("name", "description"));
  set("focusKw", kws.find((k) => k.isMain)?.term || ""); set("secondaryKw", kws.filter((k) => !k.isMain).map((k) => k.term).join(", "));
  set("slug", d.seoSlug || ""); slugTouched = !!d.seoSlug;
  if (d.memberId && f.author.querySelector(`option[value="${d.memberId}"]`)) f.author.value = d.memberId;
  set("audience", extra.audience); set("intent", extra.intent || ""); set("imgAlt", d.media?.altText || d.media?.wixMedia?.image?.altText || "");
  set("readMins", extra.readMins || ""); set("imgFilename", extra.imgFilename);
  set("ogTitle", metaOf("property", "og:title")); set("ogDesc", metaOf("property", "og:description"));
  set("ogType", metaOf("property", "og:type") || "article"); set("ogImage", metaOf("property", "og:image"));
  set("twCard", metaOf("name", "twitter:card") || "summary_large_image");
  const fi = extra.fi || {};
  set("fiHeadline", fi.headline); set("fiSub", fi.sub); set("fiText", fi.text); set("fiCta", fi.cta); set("fiCtaUrl", fi.ctaUrl);
  const img = d.media?.wixMedia?.image;
  const box = pick("blogCover"), prev = box.querySelector(".img-prev");
  if (img?.id) { box._media = { id: img.id, url: "https://static.wixstatic.com/media/" + img.id, existing: true }; prev.src = box._media.url; prev.classList.remove("hidden"); }
  const live = d.status === "PUBLISHED";
  EDIT = { id: d.id, live, bodyOrig: f.body.value, media: d.media || null };
  $("#editBar").innerHTML = `<span>Editing ${live ? "live article" : "draft"}: <b>${esc(d.title || "(untitled)")}</b></span><button type="button" class="btn ghost sm" id="cancelEdit">Cancel editing</button>` +
    (unsupported ? `<small class="warn">This article has ${unsupported} block(s) the editor can't show (like images or embeds). They stay as they are unless you change the article text.</small>` : "");
  $("#editBar").classList.remove("hidden");
  $("#blogFormTitle").textContent = "Edit article";
  $('#blogForm button[data-mode="draft"]').textContent = live ? "Save changes as draft" : "Save draft";
  $('#blogForm button[data-mode="publish"]').textContent = live ? "Update live article" : "Publish now";
  seoRefresh(); $("#blogForm").scrollIntoView({ behavior: "smooth", block: "start" });
}
function cancelEdit(silent) {
  EDIT = null;
  const f = $("#blogForm"); if (!silent) { f.reset(); slugTouched = false; pick("blogCover")._reset(); seoRefresh(); }
  $("#editBar").classList.add("hidden"); $("#editBar").innerHTML = "";
  $("#blogFormTitle").textContent = "New article";
  $('#blogForm button[data-mode="draft"]').textContent = "Save draft";
  $('#blogForm button[data-mode="publish"]').textContent = "Publish now";
}
$("#editBar").addEventListener("click", (e) => { if (e.target.id === "cancelEdit") cancelEdit(); });

function fiBannerHtml(f, imgSrc) {
  const h = f.fiHeadline.value.trim(), sub = f.fiSub.value.trim(), txt = f.fiText.value.trim(), cta = f.fiCta.value.trim();
  if (!imgSrc) return "";
  if (!h && !sub && !txt && !cta) return `<img src="${esc(imgSrc)}" alt="${esc(f.imgAlt.value)}">`;
  return `<div class="fi-banner"><img src="${esc(imgSrc)}" alt="${esc(f.imgAlt.value)}"><div class="fi-text">${h ? `<h2 style="margin:0 0 4px">${esc(h)}</h2>` : ""}${sub ? `<p style="margin:0 0 6px;font-weight:600">${esc(sub)}</p>` : ""}${txt ? `<p class="small" style="margin:0 0 10px">${esc(txt)}</p>` : ""}${cta ? `<span class="btn gold sm">${esc(cta)} &rarr;</span>` : ""}</div></div>`;
}

$("#blogPreviewBtn").addEventListener("click", () => {
  const f = $("#blogForm"), box = $("#blogPreview"), prev = pick("blogCover").querySelector(".img-prev");
  box.innerHTML = fiBannerHtml(f, prev.classList.contains("hidden") ? "" : prev.src) + `<p class="small muted" style="margin:0">Google preview:</p><div class="small" style="border:1px solid var(--line);border-radius:10px;padding:10px;margin:4px 0 14px"><span style="color:#8ab4f8">${esc(f.metaTitle.value || f.title.value || "Untitled")}</span><br><span style="color:#7ee2a8">rajeshsalipalli-afk.github.io › post › ${esc(f.slug.value)}</span><br>${esc(f.metaDesc.value || f.excerpt.value)}</div><h1>${esc(f.title.value || "Untitled")}</h1>` +
    (f.excerpt.value ? `<p class="muted">${esc(f.excerpt.value)}</p>` : "") +
    blocks(f.body.value).map((b) => b.t === "p" ? `<p>${inlineToHtml(b.text)}</p>` : b.t === "h" ? `<h${b.level}>${inlineToHtml(b.text)}</h${b.level}>`
      : b.t === "table" ? `<table class="pv-table">${b.rows.map((r, i) => `<tr>${r.map((c) => i === 0 && b.rows.length > 1 ? `<th>${inlineToHtml(c)}</th>` : `<td>${inlineToHtml(c)}</td>`).join("")}</tr>`).join("")}</table>`
      : b.t === "box" ? `<div class="pv-box">${inlineToHtml(b.text)}</div>`
      : `<ul>${b.items.map((i) => `<li>${inlineToHtml(i)}</li>`).join("")}</ul>`).join("");
  box.classList.remove("hidden"); box.scrollIntoView({ behavior: "smooth", block: "nearest" });
});
$("#blogForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, msg = $("#blogMsg"), publish = e.submitter?.dataset.mode === "publish";
  if (publish && !(await ask((EDIT?.live ? "Update the live article \"" : "Publish \"") + f.title.value + "\" on your blog now?"))) return;
  const btns = $$("button", f); btns.forEach((b) => (b.disabled = true));
  try {
    if (!MEMBER_ID) throw new Error("No blog author found on the site.");
    setMsg(msg, "Preparing…");
    const cover = await mediaFromPicker(pick("blogCover"));
    const tagIds = [];
    for (const label of f.tags.value.split(",").map((s) => s.trim()).filter(Boolean)) {
      let id = null;
      try { id = (await api("/blog/v3/tags", { method: "POST", body: { label } })).tag?.id; }
      catch { try { id = (await api("/blog/v3/tags/query", { method: "POST", body: { query: { filter: { label }, paging: { limit: 1 } } } })).tags?.[0]?.id; } catch {} }
      if (id) tagIds.push(id);
    }
    const v = (k) => (f[k].value || "").trim();
    const draftPost = { title: v("title"), memberId: v("author") || MEMBER_ID, richContent: toRicos(f.body.value), commentingEnabled: true, language: "en" };
    if (v("excerpt")) draftPost.excerpt = v("excerpt");
    if (f.category.value) draftPost.categoryIds = [f.category.value];
    if (tagIds.length) draftPost.tagIds = tagIds;
    if (v("slug")) draftPost.seoSlug = slugify(v("slug"));
    if (cover) draftPost.media = { wixMedia: { image: { id: cover.id, altText: v("imgAlt") || undefined } }, displayed: true, custom: true, altText: v("imgAlt") || undefined };
    else if (EDIT?.media) draftPost.media = { ...EDIT.media, altText: v("imgAlt") || EDIT.media.altText };
    if (EDIT && f.body.value === EDIT.bodyOrig) delete draftPost.richContent; // keep blocks the editor can't show
    const metaTitle = v("metaTitle") || v("title"), metaDesc = v("metaDesc") || v("excerpt");
    const meta = (key, name, content) => content ? [{ type: "meta", props: { [key]: name, content }, custom: false }] : [];
    const extra = { audience: v("audience"), intent: v("intent"), readMins: +v("readMins") || null, imgFilename: v("imgFilename"),
      fi: { headline: v("fiHeadline"), sub: v("fiSub"), text: v("fiText"), cta: v("fiCta"), ctaUrl: v("fiCtaUrl") } };
    const keywords = [v("focusKw") && { term: v("focusKw"), isMain: true }, ...v("secondaryKw").split(",").map((t) => t.trim()).filter(Boolean).map((term) => ({ term, isMain: false }))].filter(Boolean);
    draftPost.seoData = {
      tags: [
        ...(v("metaTitle") ? [{ type: "title", children: v("metaTitle"), custom: false }] : []),
        ...meta("name", "description", metaDesc),
        ...meta("name", "keywords", keywords.map((k) => k.term).join(", ")),
        ...meta("property", "og:title", v("ogTitle") || metaTitle),
        ...meta("property", "og:description", v("ogDesc") || metaDesc),
        ...meta("property", "og:type", v("ogType") || "article"),
        ...meta("property", "og:image", v("ogImage") || cover?.url || ""),
        ...meta("name", "twitter:card", v("twCard") || "summary_large_image"),
        { type: "meta", props: { name: "rs-extra", content: JSON.stringify(extra) }, custom: true }
      ],
      settings: { keywords }
    };
    setMsg(msg, publish ? "Publishing…" : "Saving draft…");
    let r;
    if (EDIT) {
      draftPost.id = EDIT.id;
      r = await api("/blog/v3/draft-posts/" + EDIT.id, { method: "PATCH", body: { draftPost, action: publish ? "UPDATE_PUBLISH" : "UPDATE", fieldsets: ["URL"] } });
      setMsg(msg, publish ? "Updated! The live article shows the changes within a few seconds." : EDIT.live ? "Changes saved as a draft. Press \"Update live article\" when you want them on the blog." : "Draft saved.");
      cancelEdit(true);
    } else {
      r = await api("/blog/v3/draft-posts", { method: "POST", body: { draftPost, publish, fieldsets: ["URL"] } });
      setMsg(msg, publish ? "Published! It shows on your blog within a few seconds." : "Draft saved. Publish it from the list when ready.");
    }
    f.reset(); slugTouched = false; pick("blogCover")._reset(); $("#blogPreview").classList.add("hidden"); seoRefresh();
    setTimeout(loadPosts, 2500);
    return r;
  } catch (err) { setMsg(msg, "Couldn't save: " + err.message, false); }
  finally { btns.forEach((b) => (b.disabled = false)); }
});

/* ================= EMAIL ================= */
async function initEmail() {
  try {
    const a = (await api("/email-marketing/v1/account-details")).accountDetails;
    const q = a.package?.monthlyQuotaAllocation?.emails, used = a.quotaPeriod?.quotaUsage?.emails ?? 0;
    $("#emailQuota").textContent = (a.status === "ACTIVE" ? "" : a.status + " · ") + (q > 0 ? `${used} / ${q} emails used this month` : `${used} emails sent this month`);
  } catch (e) { $("#emailQuota").textContent = "Quota unavailable"; }
  countAudiences(); loadCampaigns(); renderEmail();
}
async function countAudiences() {
  const set = (k, n) => { const el = $(`[data-count="${k}"]`); if (el) el.textContent = n == null ? "" : `(${n})`; };
  try { set("subscribers", (await api("/contacts/v5/contacts/count", { method: "POST", body: { filter: { "email.subscriptionStatus.status": "SUBSCRIBED" } } })).count); } catch { set("subscribers", null); }
  try { set("all", (await api("/contacts/v5/contacts/count", { method: "POST", body: {} })).count); } catch { set("all", null); }
  try { set("enquiries", (await enquiryContactIds()).length); } catch { set("enquiries", null); }
}
async function enquiryContactIds() {
  const ids = new Set(); let cursor = null;
  do {
    const q = cursor ? { cursorPaging: { limit: 100, cursor } } : { filter: { namespace: "wix.form_app.form", formId: FORM_ID }, cursorPaging: { limit: 100 } };
    const r = await api("/form-submission-service/v4/submissions/namespace/query", { method: "POST", body: { query: q } });
    (r.submissions || []).forEach((s) => s.contactId && ids.add(s.contactId));
    cursor = r.metadata?.hasNext ? r.metadata.cursors?.next : null;
  } while (cursor);
  return [...ids];
}
async function audienceIds(kind) {
  if (kind === "enquiries") return enquiryContactIds();
  const ids = []; let cursor = null;
  const filter = kind === "subscribers" ? { "email.subscriptionStatus.status": "SUBSCRIBED" } : undefined;
  do {
    const search = cursor ? { cursorPaging: { limit: 100, cursor } } : { cursorPaging: { limit: 100 }, ...(filter ? { filter } : {}) };
    const r = await api("/contacts/v5/contacts/search", { method: "POST", body: { search } });
    (r.contacts || []).forEach((c) => c.email?.email && ids.push(c.id));
    cursor = r.pagingMetadata?.hasNext ? r.pagingMetadata.cursors?.next : null;
  } while (cursor);
  return ids;
}
function emailHtml(v, imgUrl) {
  const p = "font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#2b3445;margin:0 0 14px";
  return `<!doctype html><html><body style="margin:0;background:#eef1f7"><span style="display:none;max-height:0;overflow:hidden">${esc(v.preheader || "")}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1f7;padding:24px 0"><tr><td align="center">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#021945;padding:22px 32px"><img src="https://static.wixstatic.com/media/a72cd6_10d1fd1ca7ac47bda18bb01c43d253e7~mv2.png/v1/fit/w_240,h_100,q_90/logo.png" width="110" alt="Rajesh Salipalli" style="display:block"></td></tr>
${imgUrl ? `<tr><td><img src="${esc(imgUrl)}" width="640" alt="" style="display:block;width:100%;height:auto"></td></tr>` : ""}
<tr><td style="padding:30px 32px 10px">${v.headline ? `<h1 style="font-family:Arial,sans-serif;font-size:26px;line-height:1.25;color:#021945;margin:0 0 16px">${esc(v.headline)}</h1>` : ""}
${toHtml(v.body, p)}
${v.ctaText && v.ctaUrl ? `<p style="margin:24px 0 10px"><a href="${esc(v.ctaUrl)}" style="display:inline-block;background:#f5b81c;color:#111111;font-family:Arial,sans-serif;font-weight:bold;font-size:16px;text-decoration:none;padding:14px 28px;border-radius:999px">${esc(v.ctaText)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:22px 32px 28px;border-top:1px solid #e6e9f0;font-family:Arial,sans-serif;font-size:13px;color:#7a8499">Rajesh Salipalli · Creative Head, Designer &amp; Marketing Head<br><a href="${PUBLIC_SITE}" style="color:#c8900a">${PUBLIC_SITE.replace("https://", "")}</a> · +91 97005 01564</td></tr>
</table></td></tr></table></body></html>`;
}
function emailValues() { const f = $("#emailForm"); return Object.fromEntries(["subject", "preheader", "headline", "body", "ctaText", "ctaUrl"].map((k) => [k, f[k].value.trim()])); }
function renderEmail() {
  const prev = pick("emailImg").querySelector(".img-prev");
  $("#emailFrame").srcdoc = emailHtml({ ...emailValues(), body: $("#emailForm").body.value || "Your message shows here." }, prev.classList.contains("hidden") ? "" : prev.src);
}
$("#emailPreviewBtn").addEventListener("click", renderEmail);
let pendingRender; $("#emailForm").addEventListener("input", () => { clearTimeout(pendingRender); pendingRender = setTimeout(renderEmail, 500); });
let lastCampaign = null; // reuse the same draft for tests and the final send when nothing changed
async function buildCampaign() {
  const v = emailValues();
  if (!v.subject || !v.body) throw new Error("Add a subject and a message first.");
  const img = await mediaFromPicker(pick("emailImg"));
  const html = emailHtml(v, img?.url);
  const sig = JSON.stringify([v, img?.url]);
  if (lastCampaign && lastCampaign.sig === sig) return lastCampaign.id;
  const r = await api("/email-marketing/v1/campaigns", { method: "POST", body: { composer: { composerDataJson: JSON.stringify({ html }) }, campaignEditorType: { value: "HTML" }, emailSubject: v.subject, emailPreheader: v.preheader || undefined } });
  lastCampaign = { id: r.campaign.campaignId, sig };
  return lastCampaign.id;
}
$("#emailTestBtn").addEventListener("click", async (e) => {
  const msg = $("#emailMsg"), to = $("#emailForm").testTo.value.trim();
  if (!to) return setMsg(msg, "Add an email address for the test.", false);
  e.target.disabled = true; setMsg(msg, "Sending test…");
  try { const id = await buildCampaign(); await api(`/email-marketing/v1/campaigns/${id}/test`, { method: "POST", body: { toEmailAddress: to, emailSubject: emailValues().subject } }); setMsg(msg, "Test sent to " + to + "."); }
  catch (err) { setMsg(msg, "Test failed: " + err.message, false); }
  finally { e.target.disabled = false; }
});
$("#emailForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, msg = $("#emailMsg"), kind = f.aud.value;
  const btns = $$("button", f); btns.forEach((b) => (b.disabled = true));
  try {
    setMsg(msg, "Finding recipients…");
    const ids = await audienceIds(kind);
    if (!ids.length) throw new Error("No contacts in this audience yet.");
    if (!(await ask(`Send "${emailValues().subject}" to ${ids.length} contact${ids.length > 1 ? "s" : ""} now? This can't be undone.`))) { setMsg(msg, ""); return; }
    setMsg(msg, "Sending…");
    const id = await buildCampaign();
    await api(`/email-marketing/v1/campaigns/${id}/publish`, { method: "POST", body: { emailDistributionOptions: { emailSubject: emailValues().subject, contactIds: ids.slice(0, 1000), activeContactsOnly: true } } });
    lastCampaign = null;
    setMsg(msg, "Sent! Wix checks new emailers before delivery, so it can take a few minutes to arrive.");
    f.reset(); f.testTo.value = "rajesh.salipalli@gmail.com"; pick("emailImg")._reset(); renderEmail(); setTimeout(loadCampaigns, 3000);
  } catch (err) { setMsg(msg, "Couldn't send: " + err.message, false); }
  finally { btns.forEach((b) => (b.disabled = false)); }
});
async function loadCampaigns() {
  const ul = $("#emailList"); ul.innerHTML = '<li class="muted">Loading…</li>';
  try {
    const r = await api("/email-marketing/v1/campaigns", { query: { visibilityStatuses: "PUBLISHED", optionIncludeStatistics: "true", "paging.limit": 20, "paging.offset": 0 } });
    const list = r.campaigns || [];
    ul.innerHTML = list.length ? list.map((c) => {
      const st = c.publishingData?.statistics?.email || {};
      const stats = [st.delivered != null && `${st.delivered} delivered`, st.opened != null && `${st.opened} opened`, st.clicked != null && `${st.clicked} clicked`].filter(Boolean).join(" · ");
      return `<li><div><b>${esc(c.emailSubject || c.title || "Emailer")}</b><small>${fmtDate(c.publishingData?.datePublished || c.dateCreated)} · ${esc((c.distributionStatus || "").toLowerCase().replace(/_/g, " "))}${stats ? " · " + stats : ""}</small></div></li>`;
    }).join("") : '<li class="muted">No emailers sent yet.</li>';
  } catch (e) { ul.innerHTML = `<li class="muted">Couldn't load emailers: ${esc(e.message)}</li>`; }
}
$("#emailRefresh").addEventListener("click", loadCampaigns);

/* ================= SOCIAL ================= */
const PROFILES = {
  FACEBOOK: "https://www.facebook.com/raj.digital.co",
  INSTAGRAM: "https://www.instagram.com/miraclesstudios/",
  TWITTER: "https://x.com/Rajesh65416673",
  LINKEDIN: "https://www.linkedin.com/in/rajesh-salipalli/",
  PINTEREST: "https://in.pinterest.com/rajeshsalipalli/"
};
const PLATFORMS = [
  { ch: "FACEBOOK", name: "Facebook", color: "#1877f2", ic: "f" },
  { ch: "INSTAGRAM", name: "Instagram", color: "linear-gradient(45deg,#f9a825,#e91e63,#7b1fa2)", ic: "IG", needsImg: true },
  { ch: "LINKEDIN", name: "LinkedIn", color: "#0a66c2", ic: "in" },
  { ch: "TWITTER", name: "X (Twitter)", color: "#111", ic: "X", intentOnly: true },
  { ch: "PINTEREST", name: "Pinterest", color: "#e60023", ic: "P", needsImg: true },
  { ch: "GBP", name: "Google Business", color: "#34a853", ic: "G" },
  { ch: "TIKTOK", name: "TikTok", color: "#000", ic: "TT", needsImg: true },
  { ch: "WHATSAPP", name: "WhatsApp", color: "#25d366", ic: "WA", intentOnly: true }
];
const SW_KEY = "rs-admin-social-switches";
const switches = () => JSON.parse(localStorage.getItem(SW_KEY) || '{"FACEBOOK":true,"INSTAGRAM":true,"LINKEDIN":true,"TWITTER":true}');
const STATUS = {}, ACCOUNTS = {};
async function initSocial() { renderPlatforms(); refreshSocial(); }
async function refreshSocial() {
  try {
    const f = await api("/social-publisher/v1/features", { query: { featureTypes: ["PUBLISH_POST", "SCHEDULE_POST"] } });
    const pub = (f.features || []).find((x) => x.type === "PUBLISH_POST");
    const q = pub?.quotaInfo;
    $("#socialQuota").textContent = !pub?.enabled ? "Posting not in plan" : q && q.limit > 0 ? `${q.remainingUsage} of ${q.limit} posts left this month` : "Posting available";
  } catch { $("#socialQuota").textContent = "Plan info unavailable"; }
  await Promise.all(PLATFORMS.filter((p) => !p.intentOnly).map(async (p) => {
    try {
      STATUS[p.ch] = (await api(`/social-publisher/v1/${p.ch}/long-lived-token-status`)).status;
      if (STATUS[p.ch] === "VALID") {
        const a = (await api("/social-publisher/v1/accounts", { query: { channelName: p.ch } })).accounts || [];
        const key = { FACEBOOK: "facebook", INSTAGRAM: "instagram", LINKEDIN: "linkedin", PINTEREST: "pinterest", GBP: "gbp", TIKTOK: "tiktok" }[p.ch];
        const accs = a.map((x) => x[key]).filter(Boolean);
        ACCOUNTS[p.ch] = accs.find((x) => x.settings?.default) || accs[0] || null;
        if (!ACCOUNTS[p.ch]) STATUS[p.ch] = "NO_PAGE";
      }
    } catch (e) { STATUS[p.ch] = "ERROR"; }
  }));
  renderPlatforms();
}
function renderPlatforms() {
  const sw = switches();
  $("#platforms").innerHTML = PLATFORMS.map((p) => {
    const st = STATUS[p.ch];
    const acc = ACCOUNTS[p.ch];
    const label = p.ch === "TWITTER" ? '<small class="warn">Opens a ready-to-post X window (Wix stopped direct X posting in July 2026)</small>'
      : p.ch === "WHATSAPP" ? '<small class="warn">Opens WhatsApp share with your text and link</small>'
      : st === "VALID" ? `<small class="ok">Connected${acc ? " · " + esc(acc.page?.displayName || acc.displayName || acc.username || acc.location?.displayName || acc.board?.displayName || "") : ""}</small>`
      : st === "NO_PAGE" ? '<small class="warn">Connected, but no page/account granted. Reconnect and pick your page.</small>'
      : st === undefined ? '<small>Checking…</small>'
      : `<small class="warn">${st === "INVALID" || st === "DISCONNECTED" ? "Connection expired" : "Not connected"}${p.ch === "FACEBOOK" || p.ch === "LINKEDIN" ? ", will open a share window instead" : ""}</small>`;
    const connect = !p.intentOnly && st && st !== "VALID" ? `<button class="btn ghost sm" data-connect="${p.ch}">${st === "NEVER_CREATED" ? "Connect" : "Reconnect"}</button>` : "";
    return `<div class="plat"><div class="ic" style="background:${p.color}">${p.ic}</div><div><b>${p.name}</b>${PROFILES[p.ch] ? ` <a class="small" href="${PROFILES[p.ch]}" target="_blank" rel="noopener">profile &nearr;</a>` : ""}${label}</div><div class="r">${connect}<label class="switch" title="Include ${p.name}"><input type="checkbox" data-sw="${p.ch}" ${sw[p.ch] ? "checked" : ""}><span></span></label></div></div>`;
  }).join("");
}
$("#platforms").addEventListener("change", (e) => {
  const c = e.target.closest("[data-sw]"); if (!c) return;
  const sw = switches(); sw[c.dataset.sw] = c.checked; localStorage.setItem(SW_KEY, JSON.stringify(sw));
});
$("#platforms").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-connect]"); if (!b) return;
  const name = PLATFORMS.find((p) => p.ch === b.dataset.connect)?.name || b.dataset.connect;
  const box = $("#connectHelp");
  b.disabled = true; b.textContent = "Opening…";
  try {
    const r = await api(`/social-publisher/v1/${b.dataset.connect}/connect-url`);
    // a link the owner taps works everywhere; pop-up blockers and phones often stop window.open after a wait
    box.innerHTML = `<b>Connect ${esc(name)}:</b> <a class="btn gold sm" href="${esc(r.connectUrl)}" target="_blank" rel="noopener">Open ${esc(name)} sign-in &nearr;</a><br><small>Allow access there and pick your page/account. Then come back and press Refresh.</small>`;
    box.classList.remove("hidden");
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (err) {
    box.innerHTML = `<b>${esc(name)} couldn't connect:</b> ${esc(err.status === 428 ? "your Wix social marketing plan doesn't allow another connected platform. Disconnect one in Wix, or upgrade the plan." : err.status === 403 ? "Wix only lets the site owner start a new connection from inside Wix, not from this panel." : err.message)}<br><small>You can also connect it in your <a href="https://manage.wix.com/dashboard/${SITE_ID}/home" target="_blank" rel="noopener">Wix dashboard</a> under Marketing &rarr; Social Media Marketing.</small>`;
    box.classList.remove("hidden");
  } finally { b.disabled = false; b.textContent = STATUS[b.dataset.connect] === "NEVER_CREATED" ? "Connect" : "Reconnect"; }
});
$("#socialRefresh").addEventListener("click", refreshSocial);
$("#aiCaptionBtn").addEventListener("click", async (e) => {
  const f = $("#socialForm"), idea = f.idea.value.trim() || f.caption.value.trim();
  if (!idea) return toast("Type an idea first.");
  e.target.disabled = true; e.target.textContent = "Writing…";
  try {
    const r = await api("/social-publisher/v1/generate-text", { method: "POST", body: { userInput: idea, channelName: "INSTAGRAM", tone: "professional", languageCode: "en", additionalContent: { withHashtags: true } } });
    if (r.results?.[0]?.caption) f.caption.value = r.results[0].caption; else toast("No caption came back. Try a longer idea.");
  } catch (err) { toast("AI caption failed: " + err.message); }
  finally { e.target.disabled = false; e.target.innerHTML = "&#10024; Write with AI"; }
});
function intentUrl(ch, text, link, img) {
  const t = encodeURIComponent(text), u = encodeURIComponent(link || PUBLIC_SITE);
  return {
    TWITTER: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text.slice(0, 250))}${link ? "&url=" + u : ""}`,
    WHATSAPP: `https://wa.me/?text=${encodeURIComponent(text + (link ? "\n" + link : ""))}`,
    FACEBOOK: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    LINKEDIN: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    PINTEREST: img ? `https://pinterest.com/pin/create/button/?url=${u}&media=${encodeURIComponent(img)}&description=${t}` : null
  }[ch] || null;
}
function contentFor(ch, acc, caption, link, img) {
  const text = link && !caption.includes(link) ? caption + "\n\n" + link : caption;
  const mw = img ? { mediaWrapper: { media: [{ type: "IMAGE", url: img }] } } : {};
  switch (ch) {
    case "FACEBOOK": return { type: "POST", facebookPost: { pageId: acc.page?.id, caption: text, ...(img ? { imageUrl: img } : link ? { link } : {}) } };
    case "INSTAGRAM": return { type: "POST", instagramPost: { imageUrl: img, caption } };
    case "LINKEDIN": return { type: "POST", linkedinPost: { authorId: acc.id, caption: text, ...mw } };
    case "PINTEREST": return { type: "POST", pinterestPost: { boardId: acc.board?.id, title: caption.split("\n")[0].slice(0, 100), description: caption.slice(0, 800), ...(link ? { link } : {}), ...mw } };
    case "GBP": return { type: "POST", gbpPost: { locationId: acc.location?.id, description: text.slice(0, 1500), ...mw } };
    case "TIKTOK": return { type: "POST", tiktokPhoto: { title: caption.split("\n")[0].slice(0, 90), description: text.slice(0, 4000), privacyLevel: (acc.privacyLevelOptions || []).includes("PUBLIC_TO_EVERYONE") ? "PUBLIC_TO_EVERYONE" : (acc.privacyLevelOptions || [])[0], ...mw } };
  }
}
const CONTENT_KEY = { FACEBOOK: "facebookPost", INSTAGRAM: "instagramPost", LINKEDIN: "linkedinPost", PINTEREST: "pinterestPost", GBP: "gbpPost", TIKTOK: "tiktokPhoto" };
$("#socialForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, msg = $("#socialMsg"), out = $("#socialResults");
  const caption = f.caption.value.trim(), link = f.link.value.trim();
  const sw = switches(); const on = PLATFORMS.filter((p) => sw[p.ch]);
  if (!on.length) return setMsg(msg, "Switch on at least one platform.", false);
  const direct = on.filter((p) => !p.intentOnly && STATUS[p.ch] === "VALID" && ACCOUNTS[p.ch]);
  const viaShare = on.filter((p) => !direct.includes(p));
  if (!(await ask(`Post now to: ${on.map((p) => p.name).join(", ")}?`))) return;
  out.innerHTML = ""; const add = (cls, html) => out.insertAdjacentHTML("beforeend", `<li class="${cls}">${html}</li>`);
  const btn = $("button[type=submit]", f); btn.disabled = true; setMsg(msg, "Posting…");
  let img = null;
  try { img = (await mediaFromPicker(pick("socialImg")))?.url || null; } catch (err) { add("err", "Image upload failed: " + esc(err.message)); }
  const ref = uid();
  for (const p of direct) {
    if (p.needsImg && !img) { add("err", `<b>${p.name}</b>: needs an image, skipped.`); continue; }
    try {
      const c = contentFor(p.ch, ACCOUNTS[p.ch], caption, link, img);
      const item = { channel: { name: p.ch, accountId: ACCOUNTS[p.ch].id }, type: c.type, consumerInfo: { name: "rajesh-admin-panel" }, referenceId: ref + "-" + p.ch, [CONTENT_KEY[p.ch]]: c[CONTENT_KEY[p.ch]] };
      const d = await api("/social-publisher/v1/items", { method: "POST", body: { item } });
      const r = await api("/social-publisher/v1/publish-by-id", { method: "POST", body: { id: d.item.id } });
      const it = r.item || {};
      add(it.status === "FAILED" ? "err" : "ok", `<b>${p.name}</b>: ${esc((it.status || "sent").toLowerCase())}${it.externalItemUrl ? ` · <a href="${esc(it.externalItemUrl)}" target="_blank" rel="noopener">view post</a>` : ""}${it.publicationError ? " · " + esc(it.publicationError.message || "") : ""}`);
    } catch (err) { add("err", `<b>${p.name}</b>: ${esc(err.message)}`); }
  }
  for (const p of viaShare) {
    const u = intentUrl(p.ch, caption, link, img);
    if (u) add("ok", `<b>${p.name}</b>: <a class="btn ghost sm" href="${esc(u)}" target="_blank" rel="noopener">Open ${p.name} to post &nearr;</a>`);
    else add("err", `<b>${p.name}</b>: not connected. Press Connect on the right to post here directly.`);
  }
  setMsg(msg, "Done. Check each line below.");
  btn.disabled = false;
});

/* ================= ENQUIRIES ================= */
let ENQ = [], ENQ_CURSOR = null;
const SEEN_KEY = "rs-admin-enq-seen";
const val = (v) => v == null ? "" : typeof v === "object" ? (Array.isArray(v) ? v.map(val).join(", ") : v.stringValue ?? v.numberValue ?? v.boolValue ?? (v.listValue ? v.listValue.values.map(val).join(", ") : JSON.stringify(v))) : v;
async function loadEnquiries(reset) {
  if (reset) { ENQ = []; ENQ_CURSOR = null; }
  const q = ENQ_CURSOR ? { cursorPaging: { limit: 100, cursor: ENQ_CURSOR } } : { filter: { namespace: "wix.form_app.form", formId: FORM_ID }, sort: [{ fieldName: "createdDate", order: "DESC" }], cursorPaging: { limit: 100 } };
  const r = await api("/form-submission-service/v4/submissions/namespace/query", { method: "POST", body: { query: q } });
  ENQ.push(...(r.submissions || []).map((s) => toEnq(s)));
  if (reset) {
    // Wix Forms' spam filter moves some enquiries to a spam folder: show them too, so no lead is lost
    try {
      const sp = await api("/form-spam-submission-report-service/v4/form-spam-submission-reports/namespace/query", { method: "POST", body: { query: { filter: { namespace: "wix.form_app.form", formId: FORM_ID }, cursorPaging: { limit: 100 } } } });
      ENQ.push(...(sp.formSpamSubmissionReports || []).map((s) => ({ ...toEnq(s), spam: true, reason: (s.reportReason || "").toLowerCase().replace(/_/g, " ") })));
      ENQ.sort((a, b) => new Date(b.date) - new Date(a.date));
    } catch {}
  }
  ENQ_CURSOR = r.metadata?.hasNext ? r.metadata.cursors?.next : null;
  const seen = Number(localStorage.getItem(SEEN_KEY) || 0);
  const fresh = ENQ.filter((x) => new Date(x.date).getTime() > seen).length;
  const badge = $("#enqBadge"); badge.textContent = fresh; badge.classList.toggle("hidden", !fresh);
  if (loaded.enq) renderEnq();
}
function toEnq(s) {
    const v = s.submissions || {};
    return { id: s.id, date: s.createdDate, name: val(v.full_name), email: val(v.email), phone: val(v.phone), company: val(v.company), type: val(v.enquiry_for), services: val(v.services), budget: val(v.budget), message: val(v.message), subscribe: val(v.subscribe) === true || val(v.subscribe) === "true" };
}
function initEnq() {
  loadEnquiries(true).then(() => { localStorage.setItem(SEEN_KEY, String(Date.now())); $("#enqBadge").classList.add("hidden"); }).catch((e) => { $("#enqTable tbody").innerHTML = `<tr><td colspan="11" class="muted">Couldn't load enquiries: ${esc(e.message)}</td></tr>`; });
}
function filtered() {
  const s = $("#enqSearch").value.trim().toLowerCase(), t = $("#enqType").value;
  return ENQ.filter((x) => (!t || x.type === t) && (!s || [x.name, x.email, x.company, x.message, x.phone].join(" ").toLowerCase().includes(s)));
}
function renderEnq() {
  const seen = Number(localStorage.getItem(SEEN_KEY) || 0), rows = filtered();
  const wk = Date.now() - 7 * 864e5;
  $("#enqStats").innerHTML = `<div><b>${ENQ.length}</b><small>Total</small></div><div><b>${ENQ.filter((x) => new Date(x.date) > wk).length}</b><small>Last 7 days</small></div><div><b>${ENQ.filter((x) => /Design/.test(x.type)).length}</b><small>Design</small></div><div><b>${ENQ.filter((x) => /Marketing/.test(x.type)).length}</b><small>Marketing</small></div><div><b>${ENQ.filter((x) => x.subscribe).length}</b><small>Subscribed</small></div>`;
  $("#enqTable tbody").innerHTML = rows.length ? rows.map((x) => {
    const wa = x.phone ? "https://wa.me/" + x.phone.replace(/[^\d]/g, "") : "";
    return `<tr class="${new Date(x.date).getTime() > seen ? "new" : ""}"><td>${fmtDate(x.date)}</td><td>${esc(x.name)}${x.spam ? `<br><span class="tag draft" title="${esc(x.reason)}">Spam filter</span>` : ""}</td><td><a href="mailto:${esc(x.email)}?subject=${encodeURIComponent("Re: your " + (x.type || "") + " enquiry")}">${esc(x.email)}</a></td><td>${esc(x.phone)}</td><td>${esc(x.company)}</td><td>${esc(x.type)}</td><td>${esc(x.services)}</td><td>${esc(x.budget)}</td><td class="msgcell">${esc(x.message)}</td><td>${x.subscribe ? "Yes" : ""}</td><td><div class="acts">${x.spam ? `<button class="btn ghost sm" data-notspam="${esc(x.id)}">Not spam</button>` : ""}${wa ? `<a class="btn ghost sm" href="${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</div></td></tr>`;
  }).join("") : '<tr><td colspan="11" class="muted">No enquiries yet. They appear here as soon as someone sends the form on your site.</td></tr>';
  $("#enqMore").classList.toggle("hidden", !ENQ_CURSOR);
}
$("#enqTable").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-notspam]"); if (!b) return;
  b.disabled = true;
  try { await api(`/form-spam-submission-report-service/v4/form-spam-submission-reports/${b.dataset.notspam}/report-not-spam-submission`, { method: "POST", body: {} }); toast("Moved back to enquiries."); setTimeout(() => loadEnquiries(true).catch(() => {}), 1500); }
  catch (err) { toast("Couldn't restore: " + err.message); b.disabled = false; }
});
$("#enqSearch").addEventListener("input", () => renderEnq());
$("#enqType").addEventListener("change", () => renderEnq());
$("#enqRefresh").addEventListener("click", () => loadEnquiries(true).then(() => toast("Enquiries refreshed.")).catch((e) => toast(e.message)));
$("#enqMore").addEventListener("click", () => loadEnquiries(false).catch((e) => toast(e.message)));
$("#enqCsv").addEventListener("click", () => {
  const cols = ["date", "name", "email", "phone", "company", "type", "services", "budget", "message", "subscribe"];
  const csv = [cols.join(",")].concat(filtered().map((x) => cols.map((c) => '"' + String(x[c] ?? "").replace(/"/g, '""') + '"').join(","))).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" })); a.download = "enquiries-" + new Date().toISOString().slice(0, 10) + ".csv"; a.click();
});

showLock();

/* ================= BLOG COMMENTS ================= */
// Readers send comments through a private Wix form; approved ones are copied to the public BlogComments collection.
const COMMENT_FORM_ID = "30263877-2c5c-49ff-a718-1c07b5635b70";
let COM = { pending: [], live: [] };
const postLink = (id, title) => `<a href="/post.html?slug=" data-postid="${esc(id)}" class="com-post">${esc(title || "Article")}</a>`;
async function loadCom() {
  const flt = { namespace: "wix.form_app.form", formId: COMMENT_FORM_ID };
  const [subs, spam, live] = await Promise.all([
    api("/form-submission-service/v4/submissions/namespace/query", { method: "POST", body: { query: { filter: flt, sort: [{ fieldName: "createdDate", order: "DESC" }], cursorPaging: { limit: 100 } } } }),
    api("/form-spam-submission-report-service/v4/form-spam-submission-reports/namespace/query", { method: "POST", body: { query: { filter: flt, cursorPaging: { limit: 100 } } } }).catch(() => ({})),
    api("/wix-data/v2/items/query", { method: "POST", body: { dataCollectionId: "BlogComments", query: { sort: [{ fieldName: "commentDate", order: "DESC" }], paging: { limit: 100 } } } }).catch(() => ({}))
  ]);
  const toC = (s, isSpam) => { const v = s.submissions || {}; return { id: s.id, spam: isSpam, date: s.createdDate, name: val(v.name), email: val(v.email), comment: val(v.comment), postId: val(v.post_id), postTitle: val(v.post_title) }; };
  COM.pending = [...(subs.submissions || []).map((s) => toC(s, false)), ...(spam.formSpamSubmissionReports || []).map((s) => toC(s, true))].sort((a, b) => new Date(b.date) - new Date(a.date));
  COM.live = (live.dataItems || []).map((i) => ({ id: i.id, ...i.data }));
  const n = COM.pending.filter((c) => !c.spam).length, badge = $("#comBadge");
  badge.textContent = n; badge.classList.toggle("hidden", !n);
  if (loaded.com) renderCom();
}
function renderCom() {
  const titles = Object.fromEntries(COM.pending.map((c) => [c.postId, c.postTitle]));
  $("#comPendCount").textContent = COM.pending.length ? `(${COM.pending.length})` : "";
  $("#comLiveCount").textContent = COM.live.length ? `(${COM.live.length})` : "";
  $("#comPending").innerHTML = COM.pending.length ? COM.pending.map((c) => `<div class="com-item${c.spam ? " spam" : ""}" data-id="${esc(c.id)}">
      <div class="com-top"><b>${esc(c.name)}</b>${c.email ? ` <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ""} <span class="muted small">${fmtDate(c.date)} · on ${postLink(c.postId, c.postTitle)}</span>${c.spam ? ' <span class="tag draft">Spam filter</span>' : ""}</div>
      <p class="com-text">${esc(c.comment).replace(/\n/g, "<br>")}</p>
      <textarea class="com-reply" rows="2" placeholder="Your reply (optional, shown under the comment)"></textarea>
      <div class="acts"><button class="btn sm" data-approve="${esc(c.id)}">Approve</button><button class="btn ghost sm danger" data-cdel="${esc(c.id)}">Delete</button></div>
    </div>`).join("") : '<p class="muted">No new comments right now.</p>';
  $("#comLive").innerHTML = COM.live.length ? COM.live.map((c) => `<div class="com-item" data-id="${esc(c.id)}">
      <div class="com-top"><b>${esc(c.name)}</b> <span class="muted small">${fmtDate(c.commentDate?.$date || c.commentDate)} · on ${postLink(c.postId, c.postTitle || titles[c.postId])}</span></div>
      <p class="com-text">${esc(c.comment).replace(/\n/g, "<br>")}</p>
      <textarea class="com-reply" rows="2" placeholder="Your reply (optional)">${esc(c.reply || "")}</textarea>
      <div class="acts"><button class="btn ghost sm" data-savereply="${esc(c.id)}">Save reply</button><button class="btn ghost sm danger" data-cremove="${esc(c.id)}">Remove</button></div>
    </div>`).join("") : '<p class="muted">No approved comments yet.</p>';
}
function initCom() { loadCom().catch((e) => { $("#comPending").innerHTML = `<p class="muted">Couldn't load comments: ${esc(e.message)}</p>`; }); }
const dropPending = (c) => c.spam
  ? api(`/form-spam-submission-report-service/v4/form-spam-submission-reports/${c.id}`, { method: "DELETE" })
  : api(`/form-submission-service/v4/submissions/${c.id}`, { method: "DELETE", query: { permanent: "true" } });
$("#tab-com").addEventListener("click", async (e) => {
  const a = e.target.closest(".com-post");
  if (a) { e.preventDefault(); const p = (await api("/blog/v3/posts/" + a.dataset.postid).catch(() => null))?.post; if (p?.slug) open("/post.html?slug=" + encodeURIComponent(p.slug), "_blank", "noopener"); else toast("That article isn't published right now."); return; }
  const b = e.target.closest("button"); if (!b) return;
  const item = b.closest(".com-item"), reply = item?.querySelector(".com-reply")?.value.trim() || "";
  try {
    if (b.dataset.approve) {
      const c = COM.pending.find((x) => x.id === b.dataset.approve); b.disabled = true;
      const data = { postId: c.postId, postTitle: c.postTitle, name: c.name, comment: c.comment, submissionId: c.id, commentDate: { $date: new Date(c.date || Date.now()).toISOString() } };
      if (reply) data.reply = reply;
      await api("/wix-data/v2/items", { method: "POST", body: { dataCollectionId: "BlogComments", dataItem: { data } } });
      await dropPending(c).catch(() => {});
      toast("Approved. It now shows under the article."); await loadCom();
    } else if (b.dataset.cdel) {
      const c = COM.pending.find((x) => x.id === b.dataset.cdel);
      if (!(await ask(`Delete the comment from ${c.name}? This can't be undone.`))) return;
      await dropPending(c); toast("Comment deleted."); await loadCom();
    } else if (b.dataset.savereply) {
      const c = COM.live.find((x) => x.id === b.dataset.savereply); const { id, ...rest } = c;
      const data = { ...rest, _id: id }; if (reply) data.reply = reply; else delete data.reply;
      await api("/wix-data/v2/items/" + id, { method: "PUT", body: { dataCollectionId: "BlogComments", dataItem: { id, data } } });
      toast(reply ? "Reply saved. It shows under the comment." : "Reply removed."); await loadCom();
    } else if (b.dataset.cremove) {
      const c = COM.live.find((x) => x.id === b.dataset.cremove);
      if (!(await ask(`Remove the comment from ${c.name} from your blog? This can't be undone.`))) return;
      await api("/wix-data/v2/items/" + c.id, { method: "DELETE", query: { dataCollectionId: "BlogComments" } });
      toast("Comment removed."); await loadCom();
    }
  } catch (err) { toast("Couldn't do that: " + err.message); b.disabled = false; }
});
$("#comRefresh").addEventListener("click", () => loadCom().then(() => toast("Comments refreshed.")).catch((e) => toast(e.message)));

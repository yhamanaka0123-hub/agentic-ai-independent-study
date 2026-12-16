// Chat Switch: when a claude.ai conversation gets long, offers to move to a new chat (for my own use).
// Sends nothing outside the site. Turn counts come from claude.ai's own page API (same site).
// Records stay only in chrome.storage.local.

const THRESHOLD = 20;      // from this many turns (once the reply has finished), the offer can appear
const REASK_AFTER = 5;       // after "Keep going a bit longer", ask again within this many turns
const CHAIN_SUGGEST = 5;     // suggest a project when one thread reaches this many chats
const JOIN_TURNS = 1;        // from this turn on, ask whether to add the chat to a matching project
const LIST_TTL_MS = 600000;  // how often to reload the lists used to pick a project
const MATCH_MIN = 0.4;       // minimum similarity for a project suggestion (higher: fewer suggestions, fewer mistakes)
const MATCH_SHARE = 0.6;     // minimum share of similar chats that must be in the same project
const RECENT_MS = 24 * 3600 * 1000; // if the last message is this recent, the offer can appear just by opening the chat
const PENDING_TTL_MS = 120000;   // drop a pending send after this long
const LINK_TTL_MS = 600000;      // how long to wait after sending before linking the new chat
const PROMPT = (title) =>
  `「${title || "前のチャット"}」の続き。過去チャットを検索して、決まったことと残りを確認してから始めて`;

const sel = {
  input: '[data-testid="chat-input"]',
  send: '[data-testid="chat-input-send"]',
  streaming: '[data-is-streaming="true"]',
  userMsg: '[data-testid="user-message"]',
};

const store = {
  get: (k) => chrome.storage.local.get(k).then((r) => r[k]),
  set: (k, v) => chrome.storage.local.set({ [k]: v }),
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => Date.now();

async function logEvent(type, data) {
  const ev = (await store.get("events")) || [];
  ev.push({ t: new Date().toISOString(), type, ...data });
  await store.set("events", ev.slice(-5000));
}

async function updateChat(id, patch) {
  const chats = (await store.get("chats")) || {};
  chats[id] = { ...(chats[id] || { firstSeen: new Date().toISOString() }), ...patch };
  await store.set("chats", chats);
  return chats[id];
}

function chatIdFromPath() {
  const m = location.pathname.match(/^\/chat\/([0-9a-f-]{36})/);
  return m ? m[1] : null;
}

// --- Detecting a break in the conversation -------------------------------
// After the turn threshold, offer to move when my last message looks like a break.
// Uses only fixed phrases and word overlap (no extra requests).
function messageText(m) {
  return [m.text || "", ...(m.content || []).map((c) => c.text || "")].join(" ");
}
const THANKS = /(ありがと|助かっ|助かり|完璧|できた(?!ら)|できました|解決|了解|りょうかい|オッケー|最高|ばっちり|いい感じ|thanks|thank you|thx|done|perfect|got it|works)/i;
const NOT_DONE = /(エラー|でも|けど|けれど|ない|ません|[?？]|error|but|still)/i;
const NEXT_TOPIC = /(次は|次に|つぎは|別の話|別件|話(は|が)?変わ|ところで|それとは別|話題を変え|new topic|another question|by the way|btw)/i;

function breakReason(humans) {
  const [latest, ...before] = humans || [];
  if (!latest) return null;
  const t = latest.normalize("NFKC").trim();
  if (t.length <= 40 && THANKS.test(t) && !NOT_DONE.test(t)) return "thanks";
  if (NEXT_TOPIC.test(t.slice(0, 60))) return "next_topic";
  // shares almost no words with my previous three messages (topic changed)
  const mine = words(t);
  if (mine.size >= 12 && before.length >= 2) { // 12+ words and under 5% overlap: about 7% of my messages in 250 past chats
    const seen = new Set(before.flatMap((b) => [...words(b)]));
    let shared = 0;
    for (const w of mine) if (seen.has(w)) shared++;
    if (shared / mine.size < 0.05) return "new_topic";
  }
  return null;
}

// --- Counting turns -------------------------------------------------------
async function readConversation(id) {
  const org = (document.cookie.match(/lastActiveOrg=([^;]+)/) || [])[1];
  if (org) {
    try {
      const r = await fetch(
        `/api/organizations/${org}/chat_conversations/${id}?tree=True&rendering_mode=messages`,
        { credentials: "include" }
      );
      if (r.ok) {
        const j = await r.json();
        const byId = new Map((j.chat_messages || []).map((m) => [m.uuid, m]));
        let turns = 0;
        let cur = byId.get(j.current_leaf_message_uuid);
        const lastAt = Date.parse(cur?.created_at || "") || 0;
        const seen = new Set();
        const humans = []; // my messages (up to 4, newest first); used only to detect a break, never saved
        while (cur && !seen.has(cur.uuid)) {
          seen.add(cur.uuid);
          if (cur.sender === "human") {
            turns++;
            if (humans.length < 4) humans.push(messageText(cur));
          }
          cur = byId.get(cur.parent_message_uuid);
        }
        if (!byId.size) turns = 0;
        return { turns, title: j.name || "", projectId: j.project_uuid || null, lastAt, humans, source: "api" };
      }
    } catch (e) { /* fall back to the method below */ }
  }
  // Fallback: count only what is on screen (undercounts in long chats)
  const crumb = document.querySelector('[data-testid="project-crumb"] a[href^="/project/"]');
  const pm = crumb && crumb.getAttribute("href").match(/^\/project\/([0-9a-f-]+)/);
  return {
    turns: document.querySelectorAll(sel.userMsg).length,
    title: document.title.replace(/ - Claude$/, ""),
    projectId: pm ? pm[1] : null,
    source: "dom",
  };
}

// --- On-screen banner -----------------------------------------------------
function banner(id, html, buttons) {
  document.getElementById(id)?.remove();
  const box = document.createElement("div");
  box.id = id;
  box.style.cssText =
    "position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;" +
    "background:#1f1e1d;color:#fff;padding:10px 14px;border-radius:10px;font:14px/1.4 sans-serif;" +
    "box-shadow:0 4px 16px rgba(0,0,0,.3);display:flex;gap:10px;align-items:center;max-width:90vw";
  const span = document.createElement("span");
  span.innerHTML = html;
  box.appendChild(span);
  for (const [label, fn] of buttons) {
    const b = document.createElement("button");
    b.textContent = label;
    b.style.cssText = "background:#fff;color:#1f1e1d;border:0;border-radius:6px;padding:4px 10px;cursor:pointer;font:inherit";
    b.onclick = () => { box.remove(); fn(); };
    box.appendChild(b);
  }
  document.body.appendChild(box);
  return { box, span };
}

// --- Switching ------------------------------------------------------------
// A turn count alone can't tell if it's a good break, so never move automatically; let me choose.
let offer = null; // the offer being shown { id, info, chat }

function closeOffer() {
  document.getElementById("cs-offer")?.remove();
  offer = null;
}

async function showOffer(id, info, chat, reason) {
  // If the same offer is already shown, leave it
  if (offer?.id === id && offer.info.turns === info.turns && document.getElementById("cs-offer")) return;
  const isNew = offer?.id !== id;
  offer = { id, info, chat };
  const text = reason === "fallback"
    ? `${info.turns}往復になりました。話の区切りがよければ、新しいチャットへ移れます`
    : `${info.turns}往復です。ちょうど話の区切りのようなので、新しいチャットへ移れます`;
  banner("cs-offer", text, [
    ["区切りがいいので移る", () => switchNow(id, info, chat)],
    ["もう少し続ける", async () => {
      offer = null;
      await updateChat(id, { cancelledAtTurns: info.turns });
      await logEvent("cancel", { chatId: id, turns: info.turns });
    }],
  ]);
  if (isNew) await logEvent("offer", { chatId: id, turns: info.turns, reason });
}

async function switchNow(id, info, chat) {
  offer = null;
  // Don't move mid-reply; the offer appears again when the reply ends
  if (chatIdFromPath() !== id || document.querySelector(sel.streaming)) return;
  await store.set("pending", {
    fromId: id,
    fromTitle: info.title,
    projectId: info.projectId,
    chainId: chat.chainId || id,
    chainPos: chat.chainPos || 1,
    createdAt: now(),
  });
  await updateChat(id, { switchedAt: new Date().toISOString(), turnsAtSwitch: info.turns });
  await logEvent("switch", { chatId: id, turns: info.turns, inProject: !!info.projectId });
  location.href = info.projectId ? `/project/${info.projectId}` : "/new";
}

let sending = false;

async function handlePending(pending) {
  if (sending) return;
  sending = true;
  try {
    let input = null;
    for (let i = 0; i < 30 && !input; i++) { input = document.querySelector(sel.input); if (!input) await sleep(500); }
    if (!input) throw new Error("入力欄が見つからない");
    input.focus();
    document.execCommand("selectAll");
    document.execCommand("delete");
    document.execCommand("insertText", false, PROMPT(pending.fromTitle));
    let btn = null;
    for (let i = 0; i < 20; i++) {
      btn = document.querySelector(sel.send);
      if (btn && !btn.disabled) break;
      await sleep(250);
    }
    if (!btn || btn.disabled) throw new Error("送信ボタンが押せない");
    await store.set("pending", { ...pending, sentAt: now() });
    btn.click();
  } catch (e) {
    await store.set("pending", null);
    await logEvent("send_failed", { chatId: pending.fromId, reason: String(e.message || e) });
    banner("cs-error", `自動送信できませんでした（${e.message || e}）。入力欄の文を確かめて手で送ってください。`, [["閉じる", () => {}]]);
  } finally {
    sending = false;
  }
}

// --- Project suggestion ---------------------------------------------------
// Looks at which projects hold chats with similar titles and picks one.
// Returns null when unsure (better no suggestion than a wrong one).
function words(text) {
  const out = new Set();
  const s = String(text || "").normalize("NFKC").toLowerCase();
  for (const w of s.match(/[a-z0-9]{3,}/g) || []) out.add(w);
  for (const run of s.match(/[\u4e00-\u9fff\u30a1-\u30fa\u30fc]{2,}/g) || []) {
    for (let i = 0; i + 2 <= run.length; i++) out.add(run.slice(i, i + 2));
  }
  return out;
}

function pickProject(id, title, projects, list) {
  const usable = new Map(projects.filter((p) => !p.archived_at && !p.is_starter_project).map((p) => [p.uuid, p]));
  const docs = list.map((c) => ({ id: c.uuid, project: c.project_uuid, w: words(c.name) }));
  const df = new Map();
  for (const d of docs) for (const w of d.w) df.set(w, (df.get(w) || 0) + 1);
  const weight = (w) => Math.log(Math.max(docs.length, 2) / (df.get(w) || 1)) ** 2; // rarer words weigh more
  const size = (ws) => Math.sqrt([...ws].reduce((a, w) => a + weight(w), 0)) || 1;
  const mine = words(title);
  const near = docs
    .filter((d) => d.id !== id && usable.has(d.project))
    .map((d) => {
      let s = 0;
      for (const w of mine) if (d.w.has(w)) s += weight(w);
      return { project: d.project, s: s / size(mine) / size(d.w) };
    })
    .filter((x) => x.s > 0.1)
    .sort((a, b) => b.s - a.s)
    .slice(0, 7);
  const votes = new Map();
  let total = 0;
  for (const x of near) { total += x.s; votes.set(x.project, (votes.get(x.project) || 0) + x.s); }
  const best = [...votes].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] >= MATCH_MIN && best[1] / total >= MATCH_SHARE ? usable.get(best[0]) : null;
}

let lists = null; // { at, projects, list } (this tab only; not saved)

async function findProject(id, title) {
  const org = (document.cookie.match(/lastActiveOrg=([^;]+)/) || [])[1];
  if (!org) return null;
  try {
    if (lists && now() - lists.at < LIST_TTL_MS) return pickProject(id, title, lists.projects, lists.list);
    const [projects, list] = await Promise.all(["projects", "chat_conversations"].map(async (name) => {
      const r = await fetch(`/api/organizations/${org}/${name}`, { credentials: "include" });
      if (!r.ok) throw new Error(`${name} ${r.status}`);
      return r.json();
    }));
    lists = { at: now(), projects, list };
    return pickProject(id, title, projects, list);
  } catch (e) {
    console.debug("[chat-switch]", e);
    return null;
  }
}

const looked = new Map(); // chats checked in this tab -> title at that time (check again if the title changes)
let projectBoxFor = null; // the chat the project prompt is shown for

// Prompt text. Titles and project names are inserted as text, never as HTML
function projectBanner(id, text, buttons) {
  projectBoxFor = id;
  const { box, span } = banner("cs-project", "", buttons);
  span.textContent = text;
  box.style.top = "84px"; // keep clear of the move offer (cs-offer)
}

// Only when "Add" is pressed, move the chat with the same request as claude.ai's own "Add to project"
async function moveToProject(id, projectId) {
  const org = (document.cookie.match(/lastActiveOrg=([^;]+)/) || [])[1];
  if (!org) return false;
  try {
    const r = await fetch(`/api/organizations/${org}/chat_conversations/move_many`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversation_uuids: [id], project_uuid: projectId }),
    });
    if (!r.ok) return false;
    const res = await r.json().catch(() => ({}));
    return !(res.failed && res.failed.length);
  } catch (e) {
    console.debug("[chat-switch]", e);
    return false;
  }
}

async function maybeSuggestProject(id, chat, info) {
  const pos = chat.chainPos || 1;
  // Don't ask just because an old chat was opened (only recently active chats)
  if (info.projectId || !active.has(id)) return;
  const suggested = (await store.get("suggested")) || {};
  if (suggested[chat.chainId]) return;
  let project = null;
  if (info.title && info.turns >= JOIN_TURNS && looked.get(id) !== info.title) {
    looked.set(id, info.title);
    project = await findProject(id, info.title);
  }
  if (!project && pos < CHAIN_SUGGEST) return;
  if (chatIdFromPath() !== id) { looked.delete(id); return; } // moved to another chat while checking
  suggested[chat.chainId] = new Date().toISOString();
  await store.set("suggested", suggested);

  if (project) {
    await logEvent("join_suggest", { chatId: id, chainPos: pos });
    projectBanner(id, `このチャット、「${project.name}」に入れませんか？`, [
      ["入れる", async () => {
        await logEvent("join_yes", { chatId: id });
        const later = pos > 1 ? "前のチャットも入れると、Projectの中から検索できます（拡張のアイコンから開けます）" : "";
        if (await moveToProject(id, project.uuid)) {
          await logEvent("join_moved", { chatId: id });
          projectBanner(id, `「${project.name}」に入れました。${later}`, [
            ["表示を更新", () => location.reload()],
            ["閉じる", () => {}],
          ]);
        } else {
          await logEvent("join_move_failed", { chatId: id });
          projectBanner(id,
            `自動で入れられませんでした。画面上のチャット名を押す →「Add to project」→「${project.name}」を選ぶ。${later}`,
            [["閉じる", () => {}]]);
        }
      }],
      ["入れない", () => logEvent("join_no", { chatId: id })],
    ]);
    return;
  }
  await logEvent("project_suggest", { chatId: id, chainPos: pos });
  projectBanner(id, `この流れは${pos}本目です。Projectにしませんか？`, [
    ["Project作成画面を開く", async () => {
      await logEvent("project_open", { chatId: id });
      window.open("/projects/create", "_blank");
    }],
    ["今はいい", () => {}],
  ]);
}

// --- Watching -------------------------------------------------------------
let lastId = null;
let wasStreaming = false;
let lastCheck = 0;
const active = new Set();    // chats that moved forward recently (offer allowed)
const baseline = new Map();  // turn count when first seen in this tab (counted via the API)

async function check(id, replyEnded) {
  if (replyEnded) active.add(id);
  const info = await readConversation(id);
  let chat = ((await store.get("chats")) || {})[id] || {};
  if (info.source === "api") {
    // Even if the end-of-reply signal is missed, a higher turn count shows the conversation moved on
    if (!baseline.has(id)) baseline.set(id, info.turns);
    else if (info.turns > baseline.get(id)) active.add(id);
    // Also offer for chats continued elsewhere (e.g. on the phone) or right after a reload
    if (now() - info.lastAt < RECENT_MS) active.add(id);
  } else {
    // Counting from the screen undercounts, so never go below the previous record
    info.turns = Math.max(info.turns, (chat.turns || 0) + (replyEnded ? 1 : 0));
  }
  const pending = await store.get("pending");

  // If this chat was created from an offer, link it to the previous chat
  if (pending && pending.sentAt && id !== pending.fromId && !chat.parent && now() - pending.sentAt < LINK_TTL_MS) {
    chat = await updateChat(id, {
      parent: pending.fromId,
      chainId: pending.chainId,
      chainPos: pending.chainPos + 1,
      auto: true,
    });
    await updateChat(pending.fromId, { child: id });
    await store.set("pending", null);
    await logEvent("linked", { chatId: id, parent: pending.fromId, chainPos: chat.chainPos });
  }

  chat = await updateChat(id, {
    lastSeen: new Date().toISOString(),
    turns: info.turns,
    turnsSource: info.source,
    title: info.title,
    inProject: !!info.projectId,
    chainId: chat.chainId || id,
    chainPos: chat.chainPos || 1,
  });

  await maybeSuggestProject(id, chat, info);

  // From THRESHOLD turns, offer when the conversation looks like a break; with no break, always offer within REASK_AFTER more turns.
  // After "Keep going a bit longer", or after returning to a chat you moved from, wait for a break from the 2nd turn and always offer by REASK_AFTER turns.
  const last = Math.max(chat.cancelledAtTurns || 0, chat.switchedAt ? chat.turnsAtSwitch || 0 : 0);
  const start = last ? last + 2 : THRESHOLD;
  const hard = last ? last + REASK_AFTER : THRESHOLD + REASK_AFTER;
  await updateChat(id, { nextOfferAt: start, nextOfferHard: hard });
  const reason = info.turns >= hard ? "fallback" : info.turns >= start ? breakReason(info.humans) : null;
  // Don't offer just because an old long chat was opened: only chats that moved forward in this tab or within 24 hours.
  if (reason && active.has(id) && chatIdFromPath() === id && !document.querySelector(sel.streaming)) {
    await showOffer(id, info, chat, reason);
  }
}

async function tick() {
  const path = location.pathname;
  const pending = await store.get("pending");
  if (pending && now() - pending.createdAt > (pending.sentAt ? LINK_TTL_MS : PENDING_TTL_MS)) await store.set("pending", null);
  else if (pending && !pending.sentAt && (path === "/new" || path.startsWith("/project/"))) {
    await handlePending(pending);
    return;
  }

  const id = chatIdFromPath();
  if (offer && offer.id !== id) closeOffer();
  if (projectBoxFor && projectBoxFor !== id) {
    document.getElementById("cs-project")?.remove();
    projectBoxFor = null;
  }
  if (!id) { lastId = null; return; }
  const streaming = !!document.querySelector(sel.streaming);
  const replyEnded = (wasStreaming || sawStreaming) && !streaming;
  if (!streaming) sawStreaming = false;
  const due =
    id !== lastId ||                       // opened another chat
    replyEnded ||                          // the reply ended
    now() - lastCheck > 60000;             // once a minute, just in case
  wasStreaming = streaming;
  if (streaming || !due) return;
  lastId = id;
  lastCheck = now();
  await check(id, replyEnded);
}

// Short replies finish in about 0.5 s and the 1.5 s check misses them, so catch changes as they happen
let sawStreaming = false;
new MutationObserver(() => {
  if (!sawStreaming && document.querySelector(sel.streaming)) sawStreaming = true;
}).observe(document.documentElement, {
  subtree: true, childList: true, attributes: true, attributeFilter: ["data-is-streaming"],
});

let busy = false;
setInterval(async () => {
  if (busy) return;
  busy = true;
  try { await tick(); } catch (e) { console.debug("[chat-switch]", e); }
  busy = false;
}, 1500);

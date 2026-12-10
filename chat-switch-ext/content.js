// Chat Switch: claude.aiの会話が長くなったら新しいチャットへ移る（自分専用）。
// 外部への送信はしない。会話の往復数はclaude.ai自身の画面用APIから読む（同じサイト内）。
// 記録は chrome.storage.local だけ。

const THRESHOLD = 20;      // この往復数に達したら（その返事が終わった時点で）切り替えを出す
const REASK_AFTER = 10;      // キャンセル後、さらにこの往復数で再度たずねる
const COUNTDOWN_SEC = 5;
const CHAIN_SUGGEST = 5;     // 同じ流れがこの本数続いたらProject化を勧める
const PENDING_TTL_MS = 120000;   // 送信前の待ちはこれで捨てる
const LINK_TTL_MS = 600000;      // 送信後、新しいチャットとつなぐまでの待ち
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

// --- 往復数を数える ---------------------------------------------------------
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
        const seen = new Set();
        while (cur && !seen.has(cur.uuid)) {
          seen.add(cur.uuid);
          if (cur.sender === "human") turns++;
          cur = byId.get(cur.parent_message_uuid);
        }
        if (!byId.size) turns = 0;
        return { turns, title: j.name || "", projectId: j.project_uuid || null, source: "api" };
      }
    } catch (e) { /* 下の方法へ */ }
  }
  // 予備：画面に出ている分だけ数える（長い会話では少なめに出る）
  const crumb = document.querySelector('[data-testid="project-crumb"] a[href^="/project/"]');
  const pm = crumb && crumb.getAttribute("href").match(/^\/project\/([0-9a-f-]+)/);
  return {
    turns: document.querySelectorAll(sel.userMsg).length,
    title: document.title.replace(/ - Claude$/, ""),
    projectId: pm ? pm[1] : null,
    source: "dom",
  };
}

// --- 画面の帯 ---------------------------------------------------------------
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

// --- 切り替え ---------------------------------------------------------------
let countdownFor = null;

function startCountdown(id, info, chat) {
  if (countdownFor === id) return;
  countdownFor = id;
  let left = COUNTDOWN_SEC;
  let cancelled = false;
  const text = () => `${info.turns}往復になりました。${left}秒後に新しいチャットへ移ります`;
  const { span } = banner("cs-countdown", text(), [
    ["キャンセル", async () => {
      cancelled = true;
      countdownFor = null;
      await updateChat(id, { cancelledAtTurns: info.turns });
      await logEvent("cancel", { chatId: id, turns: info.turns });
    }],
  ]);
  const timer = setInterval(async () => {
    if (cancelled) return clearInterval(timer);
    left--;
    span.textContent = text();
    if (left > 0) return;
    clearInterval(timer);
    document.getElementById("cs-countdown")?.remove();
    // 送信前に同じチャットで返事が始まっていたら中止
    if (chatIdFromPath() !== id || document.querySelector(sel.streaming)) { countdownFor = null; return; }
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
  }, 1000);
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

// --- Project化の提案 --------------------------------------------------------
async function maybeSuggestProject(id, chat, info) {
  if (info.projectId || (chat.chainPos || 1) < CHAIN_SUGGEST) return;
  const suggested = (await store.get("suggested")) || {};
  if (suggested[chat.chainId]) return;
  suggested[chat.chainId] = new Date().toISOString();
  await store.set("suggested", suggested);
  await logEvent("project_suggest", { chatId: id, chainPos: chat.chainPos });
  banner("cs-project", `この流れは${chat.chainPos}本目です。Projectにしませんか？`, [
    ["Project作成画面を開く", async () => {
      await logEvent("project_open", { chatId: id });
      window.open("/projects/create", "_blank");
    }],
    ["今はいい", () => {}],
  ]);
}

// --- 見張り -----------------------------------------------------------------
let lastId = null;
let wasStreaming = false;
let lastCheck = 0;

async function check(id, replyEnded) {
  const info = await readConversation(id);
  let chat = ((await store.get("chats")) || {})[id] || {};
  const pending = await store.get("pending");

  // 自動で作ったチャットなら、前のチャットとつなぐ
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

  const limit = chat.cancelledAtTurns ? chat.cancelledAtTurns + REASK_AFTER : THRESHOLD;
  // 古い長い会話を開いただけでは動かさない。このタブで返事が終わったときだけ。
  if (replyEnded && !chat.switchedAt && info.turns >= limit && !document.querySelector(sel.streaming)) {
    startCountdown(id, info, chat);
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
  if (!id) { lastId = null; return; }
  const streaming = !!document.querySelector(sel.streaming);
  const replyEnded = (wasStreaming || sawStreaming) && !streaming;
  if (!streaming) sawStreaming = false;
  const due =
    id !== lastId ||                       // 別のチャットを開いた
    replyEnded ||                          // 返事が終わった
    now() - lastCheck > 60000;             // 念のため1分ごと
  wasStreaming = streaming;
  if (streaming || !due) return;
  lastId = id;
  lastCheck = now();
  await check(id, replyEnded);
}

// 短い返事は0.5秒ほどで終わり、1.5秒ごとの見張りでは見逃すので、変化をその場で拾う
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

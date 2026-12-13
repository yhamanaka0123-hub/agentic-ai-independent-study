// Chat Switch: claude.aiの会話が長くなったら新しいチャットへの移動を案内する（自分専用）。
// 外部への送信はしない。会話の往復数はclaude.ai自身の画面用APIから読む（同じサイト内）。
// 記録は chrome.storage.local だけ。

const THRESHOLD = 20;      // この往復数に達したら（その返事が終わった時点で）案内を出す
const REASK_AFTER = 5;       // 「もう少し続ける」の後、さらにこの往復数で再度たずねる
const CHAIN_SUGGEST = 5;     // 同じ流れがこの本数続いたらProject化を勧める
const RECENT_MS = 24 * 3600 * 1000; // 最後のメッセージがこの時間内なら、開いただけでも案内を出す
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
        const lastAt = Date.parse(cur?.created_at || "") || 0;
        const seen = new Set();
        while (cur && !seen.has(cur.uuid)) {
          seen.add(cur.uuid);
          if (cur.sender === "human") turns++;
          cur = byId.get(cur.parent_message_uuid);
        }
        if (!byId.size) turns = 0;
        return { turns, title: j.name || "", projectId: j.project_uuid || null, lastAt, source: "api" };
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
// 往復数だけでは区切りのよさが分からないので、自動では移らず、本人に選んでもらう。
let offer = null; // 表示中の案内 { id, info, chat }

function closeOffer() {
  document.getElementById("cs-offer")?.remove();
  offer = null;
}

async function showOffer(id, info, chat) {
  // 同じ案内がもう出ていれば、そのままにする
  if (offer?.id === id && offer.info.turns === info.turns && document.getElementById("cs-offer")) return;
  const isNew = offer?.id !== id;
  offer = { id, info, chat };
  banner("cs-offer", `${info.turns}往復になりました。話の区切りがよければ、新しいチャットへ移れます`, [
    ["区切りがいいので移る", () => switchNow(id, info, chat)],
    ["もう少し続ける", async () => {
      offer = null;
      await updateChat(id, { cancelledAtTurns: info.turns });
      await logEvent("cancel", { chatId: id, turns: info.turns });
    }],
  ]);
  if (isNew) await logEvent("offer", { chatId: id, turns: info.turns });
}

async function switchNow(id, info, chat) {
  offer = null;
  // 返事の途中なら移らない。返事が終わったらまた案内が出る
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
const active = new Set();    // 最近会話が進んだチャット（案内を出してよい）
const baseline = new Map();  // このタブで最初に見たときの往復数（APIで数えたもの）

async function check(id, replyEnded) {
  if (replyEnded) active.add(id);
  const info = await readConversation(id);
  let chat = ((await store.get("chats")) || {})[id] || {};
  if (info.source === "api") {
    // 返事の終わりの合図を見逃しても、往復数が増えていれば会話が進んだと分かる
    if (!baseline.has(id)) baseline.set(id, info.turns);
    else if (info.turns > baseline.get(id)) active.add(id);
    // スマホなど別の場所で進めた会話や、再読み込みした直後のタブでも案内を出す
    if (now() - info.lastAt < RECENT_MS) active.add(id);
  } else {
    // 画面だけで数えると少なめに出るので、前の記録より減らさない
    info.turns = Math.max(info.turns, (chat.turns || 0) + (replyEnded ? 1 : 0));
  }
  const pending = await store.get("pending");

  // 案内から作ったチャットなら、前のチャットとつなぐ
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

  // 「もう少し続ける」の後や、移った後に戻って続けたときは、そこからREASK_AFTER往復で再度たずねる
  const last = Math.max(chat.cancelledAtTurns || 0, chat.switchedAt ? chat.turnsAtSwitch || 0 : 0);
  const limit = last ? last + REASK_AFTER : THRESHOLD;
  await updateChat(id, { nextOfferAt: limit });
  // 古い長い会話を開いただけでは出さない。このタブで進んだか、24時間以内に進んだチャットだけ。
  if (active.has(id) && info.turns >= limit && chatIdFromPath() === id && !document.querySelector(sel.streaming)) {
    await showOffer(id, info, chat);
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

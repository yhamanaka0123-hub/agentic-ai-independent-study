// Summarizes and exports the records (files are only saved on this computer).

const cell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (rows) => rows.map((r) => r.map(cell).join(",")).join("\n");

function download(name, text) {
  const url = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10);

// Lists the chats in the same thread as the last chat viewed, oldest first, as links (hidden if there is only one).
// Titles come from elsewhere, so insert them with textContent.
function showChain(list, currentId) {
  const current = list.find(([id]) => id === currentId)?.[1];
  if (!current?.chainId) return;
  const flow = list
    .filter(([, c]) => c.chainId === current.chainId)
    .sort(([, a], [, b]) => (a.chainPos || 1) - (b.chainPos || 1)
      || String(a.firstSeen || "").localeCompare(String(b.firstSeen || "")));
  if (flow.length < 2) return;
  const box = document.getElementById("chain");
  const head = document.createElement("h2");
  head.textContent = "この流れのチャット（古い順）";
  box.append(head);
  for (const [id, c] of flow) {
    const row = document.createElement("div");
    const a = document.createElement("a");
    a.href = `https://claude.ai/chat/${encodeURIComponent(id)}`;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = `${c.chainPos || 1}. ${c.title || "（題名なし）"}`;
    a.title = c.title || "";
    row.append(a);
    if (id === currentId) {
      row.className = "current";
      a.setAttribute("aria-current", "true");
    }
    box.append(row);
  }
  // Even in a long thread, start where the current chat is visible
  const now = box.querySelector(".current");
  box.scrollTop = now.offsetTop - box.offsetTop - box.clientHeight / 2;
}

chrome.storage.local.get(["chats", "events"]).then(({ chats = {}, events = [] }) => {
  const list = Object.entries(chats);
  const count = (t) => events.filter((e) => e.type === t).length;
  const chains = new Set(list.map(([, c]) => c.chainId));
  const [latestId, latest] = [...list].sort(([, a], [, b]) => ((a.lastSeen || "") < (b.lastSeen || "") ? 1 : -1))[0] || [];
  document.getElementById("stats").innerHTML =
    (latest ? `最後に見たチャット：${Number(latest.turns) || 0}往復（${latest.turnsSource === "api" ? "正確" : "画面の分だけ・少なめかも"}）<br>` : "") +
    (latest?.nextOfferAt
      ? `次の案内：${Number(latest.nextOfferAt)}往復から区切りで` +
        (latest.nextOfferHard ? `（遅くとも${Number(latest.nextOfferHard)}往復）` : "") + "<br>"
      : "") +
    `記録したチャット：${list.length}<br>` +
    `案内：${count("offer")}　移った：${count("switch")}　続けた：${count("cancel")}<br>` +
    `送信失敗：${count("send_failed")}　Project提案：${count("project_suggest") + count("join_suggest")}<br>` +
    `流れ（チェーン）の数：${chains.size}`;
  showChain(list, latestId);

  document.getElementById("csv").onclick = () => {
    const withTitle = document.getElementById("withTitle").checked;
    const head = ["chat_id", "first_seen", "last_seen", "turns", "turns_source", "in_project",
      "chain_id", "chain_pos", "parent", "child", "auto_created", "switched_at", "turns_at_switch",
      "cancelled_at_turns"];
    if (withTitle) head.push("title");
    const rows = list.map(([id, c]) => {
      const r = [id, c.firstSeen, c.lastSeen, c.turns, c.turnsSource, c.inProject ? 1 : 0,
        c.chainId, c.chainPos, c.parent, c.child, c.auto ? 1 : 0, c.switchedAt, c.turnsAtSwitch,
        c.cancelledAtTurns];
      if (withTitle) r.push(c.title);
      return r;
    });
    download(`chat-switch-chats-${stamp()}.csv`, toCsv([head, ...rows]));
  };

  document.getElementById("events").onclick = () => {
    const keys = ["t", "type", "chatId", "turns", "inProject", "parent", "chainPos", "reason"];
    download(`chat-switch-events-${stamp()}.csv`, toCsv([keys, ...events.map((e) => keys.map((k) => e[k]))]));
  };
});

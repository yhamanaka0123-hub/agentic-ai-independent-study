// 記録の集計と書き出し（ファイルはこのPCに保存されるだけ）。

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

chrome.storage.local.get(["chats", "events"]).then(({ chats = {}, events = [] }) => {
  const list = Object.entries(chats);
  const count = (t) => events.filter((e) => e.type === t).length;
  const chains = new Set(list.map(([, c]) => c.chainId));
  const latest = list.map(([, c]) => c).sort((a, b) => ((a.lastSeen || "") < (b.lastSeen || "") ? 1 : -1))[0];
  document.getElementById("stats").innerHTML =
    (latest ? `最後に見たチャット：${Number(latest.turns) || 0}往復（${latest.turnsSource === "api" ? "正確" : "画面の分だけ・少なめかも"}）<br>` : "") +
    (latest?.nextOfferAt ? `次の案内：${Number(latest.nextOfferAt)}往復から<br>` : "") +
    `記録したチャット：${list.length}<br>` +
    `案内：${count("offer")}　移った：${count("switch")}　続けた：${count("cancel")}<br>` +
    `送信失敗：${count("send_failed")}　Project提案：${count("project_suggest")}<br>` +
    `流れ（チェーン）の数：${chains.size}`;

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

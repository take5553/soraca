// 画面の描画とイベント処理。ルーティングは URL の #ハッシュ で行う。
//   #/            デッキ一覧
//   #/deck/<id>   カード管理
//   #/study/<id>  学習

import * as S from "./store.js";

const app = document.getElementById("app");
const dialog = document.getElementById("card-dialog");
const studyDialog = document.getElementById("study-dialog");
let data;
try {
  data = await S.load();
} catch (e) {
  // 読めないまま空データで始めると、保存でサーバーのデータを消してしまうので止める
  app.textContent = `データを読み込めませんでした（make run でサーバーを起動してから開き直してください）: ${e.message}`;
  throw e;
}
let prefs = S.loadPrefs();
let keepAdding = false; // 「連続作成」のチェック（開いている間だけ覚える）
let session = null; // { deckId, ids: [cardId], i: 今のカード, revealed: 裏を表示中 }

const persist = () => S.save(data);

const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

function parseRoute() {
  const [, page = "", id = ""] = location.hash.split("/");
  return { page, id: decodeURIComponent(id) };
}

function route() {
  const { page, id } = parseRoute();
  const deck = id && S.getDeck(data, id);
  session = null;
  if (page === "deck" && deck) return renderDeck(deck);
  if (page === "study" && deck) {
    session = {
      deckId: id,
      ids: S.studyQueue(data, id, prefs),
      i: 0,
      revealed: false,
    };
    return renderStudy();
  }
  if (location.hash && location.hash !== "#/") location.hash = "#/";
  renderHome();
}

// ---------- デッキ一覧 ----------

function renderHome() {
  session = null;
  const decks = data.decks
    .map((d) => {
      const s = S.deckStats(data, d.id);
      return `
      <li class="deck">
        <a class="deck-name" href="#/deck/${esc(d.id)}">${esc(d.name)}</a>
        <span class="counts">
          <span class="unlearned" title="未暗記">${s.unlearned}</span>
          <span class="learned" title="暗記済み">${s.learned}</span>
          <span class="muted">/ ${s.total}枚</span>
        </span>
        ${menu(
          menuItem("rename-deck", d.id, "名前を変更") +
            menuItem("delete-deck", d.id, "削除", true),
        )}
      </li>`;
    })
    .join("");

  app.innerHTML = `
    <header><h1>暗記カード</h1></header>
    ${
      data.decks.length
        ? `<p class="legend"><span class="unlearned">■</span> 未暗記 <span class="learned">■</span> 暗記済み</p>
           <ul class="decks">${decks}</ul>`
        : `<p class="empty">まだデッキがありません。下からデッキを作りましょう。</p>`
    }
    <form class="row" data-form="add-deck">
      <input name="name" placeholder="新しいデッキ名" required autocomplete="off">
      <button class="btn primary">作成</button>
    </form>
    <footer class="row">
      <button class="btn" data-action="export">バックアップを保存</button>
      <label class="btn">バックアップから復元
        <input type="file" accept="application/json,.json" data-action="import" hidden>
      </label>
    </footer>`;
}

// ---------- カード管理 ----------

function renderDeck(deck) {
  const cards = S.deckCards(data, deck.id).sort(
    (a, b) => b.createdAt - a.createdAt,
  );
  const rows = cards
    .map(
      (c) => `<li class="card-row">
            <div class="card-text">
              <div class="line">${esc(firstLine(c.front))}</div>
              <div class="line muted">${esc(firstLine(c.back))}</div>
            </div>
            <span class="badge ${c.learned ? "learned" : "unlearned"}">${c.learned ? "暗記済み" : "未暗記"}</span>
            ${menu(
              menuItem(
                c.learned ? "unset-learned" : "set-learned",
                c.id,
                c.learned ? "暗記済みを解除" : "暗記済みにする",
              ) +
                menuItem("edit-card", c.id, "編集") +
                menuItem("delete-card", c.id, "削除", true),
            )}
          </li>`,
    )
    .join("");

  const s = S.deckStats(data, deck.id);
  app.innerHTML = `
    <header class="bar">
      <a class="btn" href="#/">← 戻る</a>
      <h1>${esc(deck.name)}</h1>
      ${s.total > 0 ? `<button class="btn primary" data-action="open-study">学習する</button>` : "<span></span>"}
    </header>

    <div class="row">
      <h2 class="grow">カード一覧 <span class="muted">（${cards.length}枚）</span></h2>
      <button class="btn" data-action="add-card">＋ カードを追加</button>
    </div>
    ${cards.length ? `<ul class="cards">${rows}</ul>` : `<p class="empty">カードがまだありません。</p>`}`;
}

const firstLine = (s) => s.split("\n")[0];

// ドロップダウンメニュー（右端の ⌄ ボタン）
const menu = (items) => `
  <details class="menu">
    <summary class="menu-btn" title="メニュー" aria-label="メニュー">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
    </summary>
    <div class="menu-list">${items}</div>
  </details>`;

const menuItem = (action, id, label, danger = false) =>
  `<button type="button" class="menu-item${danger ? " danger" : ""}" data-action="${action}" data-id="${esc(id)}">${label}</button>`;

// メニューの外や項目をクリック・Esc で閉じる
function closeMenus(except) {
  for (const m of document.querySelectorAll("details.menu[open]")) {
    if (m !== except) m.open = false;
  }
}
document.addEventListener("click", (e) => {
  if (e.target.closest?.(".menu-item")) return closeMenus();
  closeMenus(e.target.closest?.(".menu"));
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeMenus();
});

// ---------- 学習 ----------

function renderStudy() {
  const deck = S.getDeck(data, session.deckId);
  // 学習中にカードが消された場合に備えて、存在しない ID は除く
  session.ids = session.ids.filter((id) => data.cards.some((c) => c.id === id));
  session.i = Math.min(session.i, session.ids.length);
  if (!session.ids.length) {
    location.hash = `#/deck/${encodeURIComponent(deck.id)}`;
    return;
  }

  const { ids, i, revealed } = session;
  // i === ids.length は全部見終えたあとの「終了！」
  const done = i >= ids.length;
  const card = done ? null : data.cards.find((c) => c.id === ids[i]);
  const verb = done ? "終了" : revealed ? "次へ" : "答えを表示";
  // 進み具合は表・裏の 1 面ごと（全部で 2N 面、「終了！」で 100%）
  const pct = Math.round(
    ((2 * Math.min(i, ids.length) + (revealed && !done ? 1 : 0)) /
      (2 * ids.length)) *
      100,
  );
  app.innerHTML = `
    <div class="study">
      <header class="study-bar">
        <a class="back" href="#/deck/${esc(deck.id)}" aria-label="中断してデッキに戻る">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>
          <span class="wide-only">中断してデッキに戻る</span>
        </a>
        <span class="title">${esc(deck.name)}</span>
        <span class="pos">${Math.min(i + 1, ids.length)} / ${ids.length}</span>
      </header>
      <div class="progress">
        <div class="progress-bar"><span style="width: ${pct}%"></span></div>
        <span class="pct">${pct}%</span>
      </div>
      <p class="hint">
        <span class="wide-only">クリックで${verb} <kbd>Enter</kbd></span>
        <span class="narrow-only">タップで${verb}</span>
      </p>
      <div class="face" data-action="flip">${done ? "終了！" : esc(revealed ? card.back : card.front)}${done ? "" : `<button class="edit-btn" data-action="edit-card" data-id="${esc(card.id)}" title="カードを編集" aria-label="カードを編集"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg></button>`}</div>
      <div class="study-actions">
        <button class="pill" data-action="step-back"${i === 0 && !revealed ? " disabled" : ""}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
          戻る <kbd class="wide-only">←</kbd>
        </button>
        <button class="pill learn${card?.learned ? " on" : ""}" data-action="learned" aria-pressed="${!!card?.learned}"${done ? " disabled" : ""}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
          暗記済み <kbd class="wide-only">Space</kbd>
        </button>
      </div>
    </div>`;
}

// 表 → 裏 → 次の表 → 裏 … → 「終了！」と進む（状態は変えない）。「終了！」で進むとデッキ詳細へ
function forward() {
  if (session.i >= session.ids.length) {
    location.hash = `#/deck/${encodeURIComponent(session.deckId)}`;
    return;
  }
  if (session.revealed) {
    session.i++;
    session.revealed = false;
  } else {
    session.revealed = true;
  }
  renderStudy();
}

// 進んだ道を逆にたどる: 「終了！」→ 最後のカードの裏 → 表 → 前のカードの裏 → 表 …
function backward() {
  if (session.i >= session.ids.length) {
    session.i = session.ids.length - 1;
    session.revealed = true;
  } else if (session.revealed) {
    session.revealed = false;
  } else if (session.i > 0) {
    session.i--;
    session.revealed = true;
  } else {
    return;
  }
  renderStudy();
}

// 暗記済みを切り替える（カードはそのまま）
function toggleLearned() {
  const card = data.cards.find((c) => c.id === session.ids[session.i]);
  if (!card) return; // 「終了！」の画面
  S.setLearned(data, card.id, !card.learned);
  persist();
  renderStudy();
}

// ---------- カードの追加・編集（モーダル） ----------

// card を渡すと編集、なければ追加
function openCardDialog(card) {
  const form = dialog.querySelector("form");
  form.reset();
  form.front.value = card?.front ?? "";
  form.back.value = card?.back ?? "";
  form.keep.checked = keepAdding;
  dialog.dataset.id = card?.id ?? "";
  dialog.dataset.added = "0";
  dialog.querySelector("[data-title]").textContent = card
    ? "カードを編集"
    : "カードを追加";
  dialog.querySelector("[data-submit]").textContent = card ? "保存" : "追加";
  dialog.querySelector(".keep").hidden = !!card;
  dialog.querySelector("[data-status]").textContent = "";
  dialog.showModal();
  form.front.focus();
}

function submitCardDialog(form) {
  const front = form.front.value;
  const back = form.back.value;
  if (!front.trim() || !back.trim()) return;
  const { id } = dialog.dataset;
  if (id) {
    S.updateCard(data, id, front, back);
  } else {
    S.addCard(data, parseRoute().id, front, back);
    keepAdding = form.keep.checked;
  }
  persist();
  // 学習中は作り直さずに今のカードを描き直す
  if (session) renderStudy();
  else route();
  if (id || !keepAdding) return dialog.close();
  // 連続作成: 閉じずに入力欄を空にする
  const n = Number(dialog.dataset.added) + 1;
  dialog.dataset.added = String(n);
  dialog.querySelector("[data-status]").textContent = `${n}枚 追加しました`;
  form.front.value = "";
  form.back.value = "";
  form.front.focus();
}

dialog.addEventListener("submit", (e) => {
  e.preventDefault();
  submitCardDialog(e.target);
});

// ---------- 学習の設定（モーダル） ----------

function openStudyDialog() {
  const form = studyDialog.querySelector("form");
  form.scope.value = prefs.scope;
  form.order.value = prefs.order;
  updateStudyCount();
  studyDialog.showModal();
}

function updateStudyCount() {
  const form = studyDialog.querySelector("form");
  const n = S.studyCount(S.deckStats(data, parseRoute().id), {
    scope: form.scope.value,
  });
  studyDialog.querySelector("[data-count]").textContent = n
    ? `${n}枚 出題します`
    : "出題するカードがありません";
  studyDialog.querySelector("[data-submit]").disabled = !n;
}

studyDialog.addEventListener("change", updateStudyCount);
studyDialog.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target;
  prefs = { scope: form.scope.value, order: form.order.value };
  S.savePrefs(prefs);
  studyDialog.close();
  location.hash = `#/study/${encodeURIComponent(parseRoute().id)}`;
});

for (const d of [dialog, studyDialog]) {
  d.addEventListener("click", (e) => {
    if (e.target.closest('[data-action="close-dialog"]')) d.close();
  });
}

// ---------- バックアップ ----------

function exportData() {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `anki3-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function importData(file) {
  try {
    const next = S.validate(JSON.parse(await file.text()));
    const msg = `${next.decks.length}デッキ・${next.cards.length}枚を読み込みます。\n今のデータはすべて置き換えられます。よろしいですか？`;
    if (!confirm(msg)) return;
    data = next;
    persist();
    route();
  } catch (e) {
    alert(`読み込めませんでした: ${e.message}`);
  }
}

// ---------- イベント ----------

app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const { action, id } = el.dataset;
  switch (action) {
    case "export":
      return exportData();
    case "flip":
      return forward();
    case "step-back":
      return backward();
    case "learned":
      return toggleLearned();
    case "set-learned":
    case "unset-learned":
      S.setLearned(data, id, action === "set-learned");
      persist();
      return route();
    case "add-card":
      return openCardDialog();
    case "open-study":
      return openStudyDialog();
    case "edit-card":
      return openCardDialog(data.cards.find((c) => c.id === id));
    case "delete-card":
      if (confirm("このカードを削除しますか？")) {
        S.deleteCard(data, id);
        persist();
        route();
      }
      return;
    case "rename-deck": {
      const deck = S.getDeck(data, id);
      const name = prompt("新しいデッキ名", deck.name);
      if (name?.trim()) {
        S.renameDeck(data, id, name);
        persist();
        route();
      }
      return;
    }
    case "delete-deck": {
      const deck = S.getDeck(data, id);
      const n = S.deckCards(data, id).length;
      if (confirm(`デッキ「${deck.name}」と${n}枚のカードを削除しますか？`)) {
        S.deleteDeck(data, id);
        persist();
        route();
      }
      return;
    }
  }
});

app.addEventListener("change", (e) => {
  if (e.target.dataset.action === "import" && e.target.files[0]) {
    importData(e.target.files[0]);
    e.target.value = "";
  }
});

app.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target;
  const f = Object.fromEntries(new FormData(form));
  switch (form.dataset.form) {
    case "add-deck": {
      if (!f.name.trim()) return;
      const deck = S.addDeck(data, f.name);
      persist();
      location.hash = `#/deck/${deck.id}`;
      return;
    }
  }
});

// Ctrl/⌘ + Enter でフォーム送信
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && e.target.form) {
    e.preventDefault();
    e.target.form.requestSubmit();
  }
});

// 学習中のキーボード操作: Enter・→ = 進む、← = 戻る、スペース = 暗記済みの切り替え
document.addEventListener("keydown", (e) => {
  if (location.hash.split("/")[1] !== "study" || !session || dialog.open)
    return;
  if (e.target.closest?.("input, textarea")) return;
  if (e.key === "Enter" || e.key === "ArrowRight") {
    e.preventDefault();
    forward();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    backward();
  } else if (e.key === " ") {
    e.preventDefault();
    toggleLearned();
  }
});

// 画面に戻ってきたら（別タブ・別端末での変更を拾うため）サーバーから読み直す。学習中・編集中は読み直さない
const busy = () => session || dialog.open || studyDialog.open;
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || busy()) return;
  try {
    const next = await S.load();
    if (busy()) return;
    data = next;
    route();
  } catch (e) {
    console.error("データの読み直しに失敗しました", e);
  }
});

// 出題設定が別タブで変更されたら読み直す
window.addEventListener("storage", (e) => {
  if (e.key === S.PREFS_KEY) prefs = S.loadPrefs();
});

window.addEventListener("hashchange", () => {
  dialog.close();
  studyDialog.close();
  route();
});
route();

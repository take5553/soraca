// 画面の描画とイベント処理。ルーティングは URL の #ハッシュ で行う。
//   #/            デッキ一覧
//   #/deck/<id>   カード管理
//   #/study/<id>  学習

import * as S from "./store.js";

const app = document.getElementById("app");
const dialog = document.getElementById("card-dialog");
const studyDialog = document.getElementById("study-dialog");
let data = S.load();
let prefs = S.loadPrefs();
let keepAdding = false; // 「連続作成」のチェック（開いている間だけ覚える）
let session = null; // { deckId, queue: [cardId], revealed, seen: [cardId] }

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
  if (page === "deck" && deck) return renderDeck(deck);
  if (page === "study" && deck) {
    session = {
      deckId: id,
      queue: S.studyQueue(data, id, prefs),
      revealed: false,
      seen: [],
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
          <span class="unlearned" title="まだ">${s.unlearned}</span>
          <span class="learned" title="覚えた">${s.learned}</span>
          <span class="muted">/ ${s.total}枚</span>
        </span>
      </li>`;
    })
    .join("");

  app.innerHTML = `
    <header><h1>暗記カード</h1></header>
    ${
      data.decks.length
        ? `<p class="legend"><span class="unlearned">■</span> まだ <span class="learned">■</span> 覚えた</p>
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
            <div class="cell front">${esc(c.front)}</div>
            <div class="cell back">${esc(c.back)}</div>
            <div class="cell meta ${c.learned ? "learned" : "unlearned"}">${c.learned ? "覚えた" : "まだ"}</div>
            <div class="cell actions">
              ${c.learned ? `<button class="btn small" data-action="unlearn" data-id="${esc(c.id)}">まだに戻す</button>` : ""}
              <button class="btn small" data-action="edit-card" data-id="${esc(c.id)}">編集</button>
              <button class="btn small danger" data-action="delete-card" data-id="${esc(c.id)}">削除</button>
            </div>
          </li>`,
    )
    .join("");

  const s = S.deckStats(data, deck.id);
  app.innerHTML = `
    <header class="row">
      <a class="btn" href="#/">← 戻る</a>
      <h1 class="grow">${esc(deck.name)}</h1>
      ${s.total > 0 ? `<button class="btn primary" data-action="open-study">学習する</button>` : ""}
    </header>

    <div class="row">
      <h2 class="grow">カード一覧 <span class="muted">（${cards.length}枚）</span></h2>
      <button class="btn" data-action="add-card">＋ カードを追加</button>
    </div>
    ${cards.length ? `<ul class="cards">${rows}</ul>` : `<p class="empty">カードがまだありません。</p>`}

    <footer class="row">
      <button class="btn" data-action="rename-deck" data-id="${esc(deck.id)}">デッキ名を変更</button>
      <button class="btn danger" data-action="delete-deck" data-id="${esc(deck.id)}">デッキを削除</button>
    </footer>`;
}

// ---------- 学習 ----------

function renderStudy() {
  const deck = S.getDeck(data, session.deckId);
  // 学習中にカードが消された場合に備えて、存在しない ID は飛ばす
  while (
    session.queue.length &&
    !data.cards.some((c) => c.id === session.queue[0])
  ) {
    session.queue.shift();
  }
  const header = `
    <header class="row">
      <a class="btn" href="#/deck/${esc(deck.id)}">← ${esc(deck.name)}</a>
    </header>`;

  if (!session.queue.length) {
    const learned = data.cards.filter(
      (c) => c.learned && session.seen.includes(c.id),
    ).length;
    app.innerHTML = `${header}
      <div class="study-card done">
        <p class="big">おつかれさまでした！</p>
        <p>${session.seen.length}枚 学習しました（覚えた: ${learned}枚）。</p>
        <a class="btn primary" href="#/">デッキ一覧へ</a>
      </div>`;
    return;
  }

  const card = data.cards.find((c) => c.id === session.queue[0]);
  app.innerHTML = `${header}
    <div class="study-card flip" data-action="flip" title="クリックで${session.revealed ? "次へ" : "答え"}（スペース）">
      <div class="face">${esc(session.revealed ? card.back : card.front)}</div>
      <button class="check${card.learned ? " on" : ""}" data-action="learned" title="覚えた（1）" aria-label="覚えた" aria-pressed="${card.learned}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
      </button>
    </div>
    <button class="btn wide end" data-action="end-study">終了する</button>`;
}

// 1 回目で答えを表示、2 回目で次のカードへ（状態は変えない）
function flip() {
  if (session.revealed) return next();
  session.revealed = true;
  renderStudy();
}

// 一巡したら終わり（戻さない）
function next() {
  session.seen.push(session.queue.shift());
  session.revealed = false;
  renderStudy();
}

// 覚えた／まだを切り替える（カードはそのまま）
function toggleLearned() {
  const card = data.cards.find((c) => c.id === session.queue[0]);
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
  route();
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
      return flip();
    case "learned":
      return toggleLearned();
    case "end-study":
      session.seen.push(...session.queue.splice(0, 1));
      session.queue = [];
      return renderStudy();
    case "unlearn":
      S.setLearned(data, id, false);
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
        location.hash = "#/";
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

// 学習中のキーボード操作: スペース/Enter = カードをクリック、1 = 覚えたの切り替え
document.addEventListener("keydown", (e) => {
  if (!session?.queue.length || e.target.closest?.("input, textarea")) return;
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    flip();
  } else if (e.key === "1") {
    e.preventDefault();
    toggleLearned();
  }
});

// 別タブで変更されたら読み直す
window.addEventListener("storage", (e) => {
  if (session) return;
  if (e.key === S.STORAGE_KEY) data = S.load();
  else if (e.key === S.PREFS_KEY) prefs = S.loadPrefs();
  else return;
  route();
});

window.addEventListener("hashchange", () => {
  dialog.close();
  studyDialog.close();
  route();
});
route();

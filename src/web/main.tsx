import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import {
  MutationCache,
  matchMutation,
  QueryClient,
} from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { LucideProvider } from "lucide-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { findLearned, learnedKey, setLearnedDefaults } from "./queries";
import "./style.css";

const isLearned = (m: Parameters<typeof matchMutation>[1]) =>
  matchMutation({ mutationKey: learnedKey }, m);

// 変更が終わったら（成功しても失敗しても）すべてのクエリを読み直す。保存に失敗したら知らせる。
// 暗記済みの切り替えは知らせず未送信の一覧に残し（Unsent.tsx）、読み直しは後ろに続きがなくなってから
// にする（途中で読み直すと、まだ送っていない切り替えが画面から一時的に消える）
const queryClient: QueryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (e, _vars, _context, m) => {
      if (!isLearned(m)) alert(`保存に失敗しました: ${e.message}`);
    },
    onSettled: (_data, _error, _vars, _context, m) => {
      if (
        isLearned(m) &&
        queryClient.isMutating({ mutationKey: learnedKey }) > 1
      )
        return;
      return queryClient.invalidateQueries();
    },
  }),
});
setLearnedDefaults(queryClient);

// 未送信の暗記済みの切り替えだけを localStorage に残す（クエリのデータは残さない）
const persistOptions = {
  persister: createAsyncStoragePersister({
    storage: window.localStorage,
    key: "anki3:unsent",
    throttleTime: 0, // 押した直後に閉じても残るように
  }),
  maxAge: Number.POSITIVE_INFINITY,
  dehydrateOptions: {
    shouldDehydrateQuery: () => false,
    shouldDehydrateMutation: (m: Parameters<typeof isLearned>[0]) =>
      isLearned(m) &&
      (m.state.status === "pending" || m.state.status === "error"),
  },
};

// 復元した送信中のものを送り直す（送れなかったものは一覧で選ぶまでそのまま）
function resumeLearned() {
  for (const m of findLearned(queryClient, "pending"))
    m.continue().catch(() => {});
}

// biome-ignore lint/style/noNonNullAssertion: index.html に必ずある
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
      onSuccess={resumeLearned}
    >
      <BrowserRouter>
        {/* アイコンの既定（デザインシステムの icon-sm・icon-stroke） */}
        <LucideProvider size={18} strokeWidth={2.5}>
          <App />
        </LucideProvider>
      </BrowserRouter>
    </PersistQueryClientProvider>
  </StrictMode>,
);

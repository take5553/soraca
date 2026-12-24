import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { LucideProvider } from "lucide-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { createQueryClient, isStatus } from "./queries";
import "./style.css";

const queryClient = createQueryClient();

// 未送信の状態の切り替えだけを localStorage に残す（クエリのデータは残さない）。
// 復元したものはログインを確かめてから送り直す（Unsent.tsx）
const persistOptions = {
  persister: createAsyncStoragePersister({
    storage: window.localStorage,
    key: "soraca:unsent",
    throttleTime: 0, // 押した直後に閉じても残るように
  }),
  maxAge: Number.POSITIVE_INFINITY,
  // 残した未送信の形を変えたら変える（違えば復元せずに捨てる）。暗記済みの真偽値を状態に変えたとき（ADR 0023）に付けた
  buster: "status",
  dehydrateOptions: {
    shouldDehydrateQuery: () => false,
    shouldDehydrateMutation: (m: Parameters<typeof isStatus>[0]) =>
      isStatus(m) &&
      (m.state.status === "pending" || m.state.status === "error"),
  },
};

// biome-ignore lint/style/noNonNullAssertion: index.html に必ずある
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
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

import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { LucideProvider } from "lucide-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { createQueryClient, isLearned } from "./queries";
import "./style.css";

const queryClient = createQueryClient();

// 未送信の暗記済みの切り替えだけを localStorage に残す（クエリのデータは残さない）。
// 復元したものはログインを確かめてから送り直す（Unsent.tsx）
const persistOptions = {
  persister: createAsyncStoragePersister({
    storage: window.localStorage,
    key: "soraca:unsent",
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

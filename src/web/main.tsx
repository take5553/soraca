import {
  MutationCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { LucideProvider } from "lucide-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import "./style.css";

// 変更が終わったら（成功しても失敗しても）すべてのクエリを読み直す。保存に失敗したら知らせる
const queryClient: QueryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (e) => alert(`保存に失敗しました: ${e.message}`),
    onSettled: () => queryClient.invalidateQueries(),
  }),
});

// biome-ignore lint/style/noNonNullAssertion: index.html に必ずある
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {/* アイコンの既定（デザインシステムの icon-sm・icon-stroke） */}
        <LucideProvider size={18} strokeWidth={2.5}>
          <App />
        </LucideProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LucideProvider } from "lucide-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
// 見た目は本体のデザインシステムに合わせる
import "../../../src/web/style.css";
import "./admin.css";

// 変更が終わったら一覧を読み直す
const queryClient: QueryClient = new QueryClient({
  defaultOptions: {
    mutations: { onSettled: () => queryClient.invalidateQueries() },
  },
});

// biome-ignore lint/style/noNonNullAssertion: index.html に必ずある
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <LucideProvider size={18} strokeWidth={2.5}>
        <App />
      </LucideProvider>
    </QueryClientProvider>
  </StrictMode>,
);

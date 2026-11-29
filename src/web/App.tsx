import { useQuery } from "@tanstack/react-query";
import { client } from "./api";

async function fetchHealth() {
  const res = await client.api.health.$get();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function App() {
  const health = useQuery({ queryKey: ["health"], queryFn: fetchHealth });

  return (
    <main>
      <h1>暗記カード</h1>
      <p>
        {health.isPending
          ? "サーバーに接続しています…"
          : health.isError
            ? `サーバーに接続できません（${health.error.message}）`
            : "サーバーと DB に接続しました"}
      </p>
    </main>
  );
}

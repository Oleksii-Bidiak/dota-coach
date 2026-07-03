import { useQuery } from "@tanstack/react-query";

interface HealthResponse {
  status: string;
}

async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch("/api/health");
  if (!response.ok) throw new Error(`API responded with ${response.status}`);
  return response.json() as Promise<HealthResponse>;
}

export function App() {
  const health = useQuery({ queryKey: ["health"], queryFn: fetchHealth });

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
      <div className="rounded-xl border border-slate-800 p-8 text-center">
        <h1 className="text-2xl font-semibold">DotaCoach</h1>
        <p className="mt-2 text-slate-400">
          Honest, post-match coaching for Dota 2.
        </p>
        <p className="mt-6 text-sm">
          API status:{" "}
          {health.isPending
            ? "checking…"
            : health.isError
              ? "unreachable"
              : health.data.status}
        </p>
      </div>
    </main>
  );
}

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { getHealth } from "./api";
import { CollectionPage } from "./CollectionPage";
import { DashboardPage } from "./DashboardPage";
import { NotePage } from "./NotePage";

type HealthStatus = "checking" | "available" | "unavailable";

const healthLabels: Record<HealthStatus, string> = {
  checking: "Checking backend…",
  available: "Backend available",
  unavailable: "Backend unavailable",
};

const healthDotClasses: Record<HealthStatus, string> = {
  checking: "bg-amber-400",
  available: "bg-emerald-400",
  unavailable: "bg-rose-400",
};

function CurrentPage() {
  const path = window.location.pathname.replace(/\/$/, "") || "/";
  if (path === "/") return <DashboardPage />;
  if (path === "/collections/all") return <CollectionPage collectionId="all" />;
  const collectionMatch = path.match(/^\/collections\/([^/]+)$/);
  if (collectionMatch?.[1]) {
    return (
      <CollectionPage collectionId={decodeURIComponent(collectionMatch[1])} />
    );
  }
  const noteMatch = path.match(/^\/notes\/([^/]+)$/);
  if (noteMatch?.[1])
    return <NotePage noteId={decodeURIComponent(noteMatch[1])} />;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <a className="mt-4 inline-block font-semibold text-sky-300" href="/">
        Return to collections
      </a>
    </div>
  );
}

export function App({ accountControl }: { accountControl?: ReactNode }) {
  const [healthStatus, setHealthStatus] = useState<HealthStatus>("checking");

  const checkHealth = useCallback(async () => {
    setHealthStatus("checking");
    try {
      await getHealth();
      setHealthStatus("available");
    } catch {
      setHealthStatus("unavailable");
    }
  }, []);

  useEffect(() => void checkHealth(), [checkHealth]);

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-8 text-slate-100 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-6xl">
        <header className="mb-9 flex items-center justify-between gap-6 border-b border-slate-800 pb-6">
          <a
            className="text-sm font-semibold tracking-[0.2em] text-sky-400 uppercase"
            href="/"
          >
            AI Study Tool
          </a>
          <div className="flex items-center gap-5">
            <div
              className="flex items-center gap-2 text-sm text-slate-300"
              role="status"
              aria-live="polite"
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${healthDotClasses[healthStatus]}`}
                aria-hidden="true"
              />
              <span>{healthLabels[healthStatus]}</span>
              {healthStatus === "unavailable" ? (
                <button
                  className="ml-2 font-medium text-sky-400 hover:text-sky-300"
                  type="button"
                  onClick={() => void checkHealth()}
                >
                  Retry
                </button>
              ) : null}
            </div>
            {accountControl}
          </div>
        </header>
        <CurrentPage />
      </div>
    </main>
  );
}

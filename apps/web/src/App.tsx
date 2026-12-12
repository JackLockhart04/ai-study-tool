import { useCallback, useEffect, useState } from "react";
import { getHealth } from "./api";

type HealthStatus = "checking" | "available" | "unavailable";

const statusDetails: Record<
  HealthStatus,
  { label: string; description: string; dotClassName: string }
> = {
  checking: {
    label: "Checking backend…",
    description: "Confirming that the study service is available.",
    dotClassName: "bg-amber-400",
  },
  available: {
    label: "Backend available",
    description: "The study service is connected and ready.",
    dotClassName: "bg-emerald-400",
  },
  unavailable: {
    label: "Backend unavailable",
    description: "The study service could not be reached.",
    dotClassName: "bg-rose-400",
  },
};

export function App() {
  const [status, setStatus] = useState<HealthStatus>("checking");

  const checkHealth = useCallback(async () => {
    setStatus("checking");

    try {
      await getHealth();
      setStatus("available");
    } catch {
      setStatus("unavailable");
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  const details = statusDetails[status];

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 py-12 text-slate-100">
      <section className="w-full max-w-xl">
        <p className="text-sm font-semibold tracking-[0.2em] text-sky-400 uppercase">
          AI Study Tool
        </p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">
          Build a clearer picture of what you know.
        </h1>
        <p className="mt-5 max-w-lg text-lg leading-8 text-slate-400">
          Organize connected notes, track your understanding, and focus your
          study time where it matters most.
        </p>

        <div
          className="mt-10 rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl shadow-black/20"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start gap-4">
            <span
              className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${details.dotClassName}`}
              aria-hidden="true"
            />
            <div className="flex-1">
              <h2 className="font-medium text-slate-100">{details.label}</h2>
              <p className="mt-1 text-sm leading-6 text-slate-400">
                {details.description}
              </p>
            </div>
          </div>

          {status === "unavailable" ? (
            <button
              className="mt-5 rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
              type="button"
              onClick={() => void checkHealth()}
            >
              Try again
            </button>
          ) : null}
        </div>
      </section>
    </main>
  );
}

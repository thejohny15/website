// app/portfolio/path/page.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import {
  getPortfolio,
  updatePortfolio,
  type Holding,
  type Portfolio,
} from "@/lib/portfolioStore";

// ---- Types (match what /api/path/propose returns) ----
type CurrentSnapshot = {
  asOf: string;                // ISO date
  inflationYoY?: number;       // %
  unemploymentRate?: number;   // %
  policyRate?: number;         // %
  gdpGrowthYoY?: number;       // %
  marketValuationNote?: string;
  risks?: string[];
};

export type Scenario = {
  id: string;                  // "base-soft-landing", ...
  name: string;                // "Base: Disinflation & soft landing"
  probability?: number;        // 0..1
  narrative: string;           // 2–5 sentences
  assumptions: {
    inflationYoY?: number;
    unemploymentRate?: number;
    policyRate?: number;
    gdpGrowthYoY?: number;
    other?: string[];
  };
  portfolioGuidance?: string;  // short preview
};

export default function PathPage() {
  const pid = useSearchParams().get("pid");
  const router = useRouter();
  const { user } = useUser();
  const userId = user?.id ?? "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<CurrentSnapshot | null>(null);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);

  const [picked, setPicked] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [proposal, setProposal] = useState<{ summary: any; holdings: Holding[] } | null>(null);
  const ranRef = useRef(false); // guard for double-run in React Strict Mode

  // Step 1: fetch snapshot + scenarios using the saved questionnaire (portfolio)
  useEffect(() => {
    if (!pid || !userId) return;
    if (ranRef.current) return;
    ranRef.current = true;

    (async () => {
      try {
        setLoading(true);
        setError(null);
        setProposal(null);

        const portfolio = getPortfolio(userId, pid);
        if (!portfolio) {
          router.replace("/dashboard");
          return;
        }

        const res = await fetch("/api/path/propose", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ portfolio }), // send full questionnaire to server
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);

        setSnapshot(data.current_snapshot);
        setScenarios(data.scenarios || []);
      } catch (e: any) {
        setError(e.message || "Failed to fetch scenarios.");
      } finally {
        setLoading(false);
      }
    })();
  }, [pid, userId, router]);

  // Step 2: build portfolio for the picked scenario
  async function buildForPicked() {
    if (!pid || !userId || !picked) return;
    try {
      setBuilding(true);
      setError(null);

      const portfolio = getPortfolio(userId, pid);
      if (!portfolio) {
        router.replace("/dashboard");
        return;
      }

      const res = await fetch("/api/path/build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ portfolio, scenarioId: picked }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);

      setProposal({ summary: data.summary, holdings: data.holdings });
    } catch (e: any) {
      setError(e.message || "Failed to build portfolio for scenario.");
    } finally {
      setBuilding(false);
    }
  }

  // Step 3: save to your store exactly like Option 1
  function acceptDraft() {
    if (!pid || !userId || !proposal) return;
    updatePortfolio(userId, pid, {
      proposalSummary: proposal.summary,
      proposalHoldings: proposal.holdings,
    });
    router.push("/dashboard");
  }

  if (!pid) return null;

  return (
    <main className="min-h-screen bg-gradient-to-br from-[var(--bg-start)] to-[var(--bg-end)] text-white p-6">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-3xl font-extrabold">Option 2 — Pick a macro path</h1>
        <p className="mt-2 text-white/90">
          AI summarizes the current economy, proposes three plausible paths. You choose one; it builds the portfolio for that path.
        </p>

        {loading ? (
          <p className="mt-8 text-white/80">Generating snapshot & scenarios…</p>
        ) : error ? (
          <div className="mt-6 rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur">
            <p className="text-red-200">{error}</p>
          </div>
        ) : (
          <>
            {/* Snapshot */}
            {snapshot && (
              <div className="mt-6 rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur">
                <h2 className="font-semibold">
                  Current snapshot (as of {new Date(snapshot.asOf).toLocaleDateString()})
                </h2>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {num(snapshot.inflationYoY) && (
                    <Stat label="Inflation (YoY)" value={`${snapshot.inflationYoY!.toFixed(1)}%`} />
                  )}
                  {num(snapshot.unemploymentRate) && (
                    <Stat label="Unemployment" value={`${snapshot.unemploymentRate!.toFixed(1)}%`} />
                  )}
                  {num(snapshot.policyRate) && (
                    <Stat label="Policy rate" value={`${snapshot.policyRate!.toFixed(2)}%`} />
                  )}
                  {num(snapshot.gdpGrowthYoY) && (
                    <Stat label="GDP growth (YoY)" value={`${snapshot.gdpGrowthYoY!.toFixed(1)}%`} />
                  )}
                </div>
                {snapshot.marketValuationNote && (
                  <p className="mt-3 text-white/80">{snapshot.marketValuationNote}</p>
                )}
                {snapshot.risks?.length ? (
                  <ul className="mt-3 list-disc pl-5 text-white/80">
                    {snapshot.risks.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            )}

            {/* Scenarios */}
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {scenarios.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setPicked(s.id)}
                  className={`text-left rounded-2xl border p-5 backdrop-blur transition ${
                    picked === s.id
                      ? "border-white bg-white/20"
                      : "border-white/20 bg-white/10 hover:bg-white/20"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold">{s.name}</h3>
                    {num(s.probability) && (
                      <span className="text-xs rounded-full border border-white/30 px-2 py-0.5 text-white/80">
                        {(s.probability! * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-white/90">{s.narrative}</p>
                  {s.assumptions && (
                    <ul className="mt-2 text-xs text-white/80 space-y-1">
                      {num(s.assumptions.inflationYoY) && <li>Inflation ≈ {s.assumptions.inflationYoY}%</li>}
                      {num(s.assumptions.unemploymentRate) && <li>Unemployment ≈ {s.assumptions.unemploymentRate}%</li>}
                      {num(s.assumptions.policyRate) && <li>Policy rate ≈ {s.assumptions.policyRate}%</li>}
                      {num(s.assumptions.gdpGrowthYoY) && <li>GDP growth ≈ {s.assumptions.gdpGrowthYoY}%</li>}
                    </ul>
                  )}
                  {s.portfolioGuidance && (
                    <p className="mt-2 text-xs text-white/70 italic">{s.portfolioGuidance}</p>
                  )}
                </button>
              ))}
            </div>

            {/* Build action */}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={buildForPicked}
                disabled={!picked || building}
                className="rounded-xl border border-white/70 bg-white/10 px-5 py-3 font-semibold backdrop-blur hover:bg-white/20 disabled:opacity-50"
              >
                {building ? "Building…" : picked ? "Build this scenario" : "Pick a scenario"}
              </button>

              <Link
                href={`/portfolio/setup?pid=${pid}`}
                className="rounded-xl border border-white/70 bg-white/10 px-5 py-3 font-semibold backdrop-blur hover:bg-white/20"
              >
                Back to options
              </Link>
            </div>

            {/* Result */}
            {proposal && (
              <div className="mt-8 space-y-6">
                <div className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur">
                  <h2 className="font-semibold">Why this portfolio?</h2>
                  <SummaryBlock summary={proposal.summary} />
                </div>

                <div className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur overflow-x-auto">
                  <table className="w-full text-left text-white/90">
                    <thead>
                      <tr className="text-white/80">
                        <th className="py-2">Symbol</th>
                        <th className="py-2">Weight</th>
                        <th className="py-2">Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {proposal.holdings.map((h) => (
                        <tr key={h.symbol} className="border-t border-white/10">
                          <td className="py-2 font-semibold">{h.symbol}</td>
                          <td className="py-2">{h.weight}%</td>
                          <td className="py-2 text-white/80">{h.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={acceptDraft}
                    className="rounded-xl bg-white text-[var(--bg-end)] px-5 py-3 font-semibold hover:opacity-95"
                  >
                    Save to dashboard
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function num(x: unknown): x is number {
  return typeof x === "number" && Number.isFinite(x);
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/20 bg-white/5 p-4">
      <div className="text-xs text-white/70">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}

function SummaryBlock({ summary }: { summary: any }) {
  if (!summary) return null;
  if (typeof summary === "string") return <p className="mt-2 text-white/90 leading-relaxed">{summary}</p>;

  const et = summary["Economic Thesis"];
  const shaped = summary["How Your Answers Shaped This"];
  const logic = summary["Portfolio Logic"];
  const tradeoffs = summary["Key Trade-offs"];

  return (
    <div className="mt-2 text-white/90 leading-relaxed space-y-4">
      {et && (
        <section>
          <h3 className="font-semibold">Economic Thesis</h3>
          <p>{et}</p>
        </section>
      )}
      {shaped && (
        <section>
          <h3 className="font-semibold">How Your Answers Shaped This</h3>
          {Array.isArray(shaped) ? (
            <ul className="list-disc pl-5">
              {shaped.map((x: any, i: number) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          ) : (
            <p>{shaped}</p>
          )}
        </section>
      )}
      {logic && (
        <section>
          <h3 className="font-semibold">Portfolio Logic</h3>
          <p>{logic}</p>
        </section>
      )}
      {tradeoffs && (
        <section>
          <h3 className="font-semibold">Key Trade-offs</h3>
          {Array.isArray(tradeoffs) ? (
            <ul className="list-disc pl-5">
              {tradeoffs.map((x: any, i: number) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          ) : (
            <p>{tradeoffs}</p>
          )}
        </section>
      )}
    </div>
  );
}

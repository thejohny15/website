"use client";
import { useEffect, useMemo, useState } from "react";
import { useUser, SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";
import Link from "next/link";
import { loadPortfolios } from "@/lib/portfolioStore";

export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-[var(--bg-start)] to-[var(--bg-end)] text-white p-6">
      <SignedOut>
        <div className="mx-auto max-w-xl text-center grid gap-4 mt-20">
          <h1 className="text-3xl font-bold">Please sign in to view your dashboard</h1>
          <SignInButton mode="modal">
            <button className="mx-auto rounded-xl bg-white text-[var(--bg-end)] px-5 py-3 font-semibold hover:opacity-95">Sign in</button>
          </SignInButton>
        </div>
      </SignedOut>

      <SignedIn>
        <UserDashboard />
      </SignedIn>
    </main>
  );
}

function UserDashboard() {
  const { user } = useUser();
  const userId = user?.id ?? "";
  const [portfolios, setPortfolios] = useState<any[]>([]);

  useEffect(() => {
    if (!userId) return;
    setPortfolios(loadPortfolios(userId));
  }, [userId]);

  const hasAny = useMemo(() => portfolios.length > 0, [portfolios]);

  if (!hasAny) {
    return (
      <div className="mx-auto max-w-2xl text-center mt-20">
        <h1 className="text-4xl font-extrabold">Create your first portfolio</h1>
        <p className="mt-2 text-white/90">You don’t have any portfolios yet. Let’s create one to get started.</p>
        <Link href="/portfolio/new" className="mt-6 inline-flex items-center justify-center rounded-xl bg-white text-[var(--bg-end)] px-5 py-3 font-semibold hover:opacity-95">Create portfolio</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl mt-10">
      <h1 className="text-3xl font-bold">Your portfolios</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {portfolios.map((p) => (
          <div key={p.id} className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur">
            <h3 className="font-semibold">{p.name}</h3>
            <p className="text-sm text-white/80">Created: {new Date(p.createdAt).toLocaleString()}</p>
          </div>
        ))}
      </div>
      <Link href="/portfolio/new" className="mt-8 inline-flex items-center justify-center rounded-xl bg-white text-[var(--bg-end)] px-5 py-3 font-semibold hover:opacity-95">New portfolio</Link>
    </div>
  );
}
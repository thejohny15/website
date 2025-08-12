// Minimal client-side store using localStorage per user. Replace with a database later.

export type Holding = { symbol: string; weight: number; note?: string };

export type Portfolio = {
  id: string;
  name: string;
  createdAt: number;
  riskTolerance: "Conservative" | "Balanced" | "Aggressive";
  timeHorizon: "0-2" | "3-5" | "6-10" | "10+";
  approximateValue?: number;
  currency?: "USD" | "EUR" | "GBP" | "CHF" | "JPY";
  exchanges?: string[]; // ["US","LSE","HKEX","ALL"]
  focus?: string;
  rebalancing?: "Monthly" | "Quarterly" | "Annually" | "On-demand";
  targetHoldings?: number;

  // Option 1: AI draft
  proposalSummary?: string;
  proposalHoldings?: Holding[];
};

const keyFor = (userId: string) => `portfolios:${userId}`;

export function loadPortfolios(userId: string): Portfolio[] {
  if (typeof window === "undefined") return [];
  const raw = localStorage.getItem(keyFor(userId));
  return raw ? (JSON.parse(raw) as Portfolio[]) : [];
}

export function savePortfolios(userId: string, items: Portfolio[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(keyFor(userId), JSON.stringify(items));
}

export function createPortfolio(
  userId: string,
  data: {
    name: string;
    riskTolerance: Portfolio["riskTolerance"];
    timeHorizon: Portfolio["timeHorizon"];
    approximateValue?: number;
    currency?: Portfolio["currency"];
    exchanges?: string[];
    focus?: string;
    rebalancing?: Portfolio["rebalancing"];
    targetHoldings?: number;
  }
) {
  const items = loadPortfolios(userId);
  const id = crypto.randomUUID();
  const createdAt = Date.now();

  items.push({
    id,
    name: data.name,
    createdAt,
    riskTolerance: data.riskTolerance,
    timeHorizon: data.timeHorizon,
    approximateValue: data.approximateValue,
    currency: data.currency,
    exchanges: data.exchanges,
    focus: data.focus,
    rebalancing: data.rebalancing,
    targetHoldings: data.targetHoldings,
  });

  savePortfolios(userId, items);
  return id;
}

export function getPortfolio(userId: string, id: string): Portfolio | null {
  return loadPortfolios(userId).find(p => p.id === id) ?? null;
}

export function updatePortfolio(userId: string, id: string, patch: Partial<Portfolio>) {
  const items = loadPortfolios(userId);
  const idx = items.findIndex(p => p.id === id);
  if (idx === -1) return;
  items[idx] = { ...items[idx], ...patch };
  savePortfolios(userId, items);
}

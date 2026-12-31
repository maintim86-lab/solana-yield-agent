export type RiskLevel = "conservative" | "medium" | "aggressive";

export type Protocol =
  | "kamino"
  | "jito"
  | "marinade"
  | "marginfi"
  | "drift"
  | "raydium"
  | "orca"
  | "meteora"
  | "native-stake";

export interface YieldOpportunity {
  id: string;
  protocol: Protocol;
  name: string;
  asset: string;          // e.g. "USDC", "SOL", "jitoSOL"
  apy: number;            // current APY %
  tvlUsd: number;
  riskScore: number;      // 0-100 (higher = safer)
  liquidityScore: number; // 0-100
  type: "lending" | "staking" | "lp" | "vault" | "lst";
  url?: string;
  lastUpdated: number;
}

export interface ScoredOpportunity extends YieldOpportunity {
  adjustedApy: number;    // risk-adjusted
  score: number;          // final ranking score
  reasons: string[];
}

export interface PortfolioPosition {
  opportunityId: string;
  protocol: Protocol;
  asset: string;
  amount: number;         // in token units
  valueUsd: number;
  entryApy: number;
  currentApy: number;
  pnlPct: number;
}

export interface AgentConfig {
  mode: "simulate" | "live";
  riskLevel: RiskLevel;
  minApyDelta: number;
  maxAllocationPct: number;
  loopIntervalMinutes: number;
  rpcUrl: string;
  privateKey?: string;
}

export interface AgentDecision {
  action: "hold" | "rebalance" | "enter" | "exit" | "compound";
  from?: ScoredOpportunity;
  to?: ScoredOpportunity;
  amountUsd?: number;
  reason: string;
  confidence: number; // 0-1
}

export interface AgentState {
  lastScan: number;
  positions: PortfolioPosition[];
  totalValueUsd: number;
  decisions: AgentDecision[];
  isRunning: boolean;
}

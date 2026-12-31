import axios from "axios";
import { YieldOpportunity, Protocol } from "./types.js";
import { logger } from "./utils/logger.js";

/**
 * Yield Scanner
 * Fetches current yield opportunities from major Solana DeFi protocols.
 * Uses public APIs + DefiLlama-style endpoints where available.
 * In production you can replace with direct on-chain reads or paid indexers (Helius, Birdeye, etc.).
 */

const DEFILLAMA_YIELDS = "https://yields.llama.fi/pools";

// Hardcoded fallback / example data when APIs are rate-limited (for demo reliability)
const FALLBACK_OPPORTUNITIES: YieldOpportunity[] = [
  {
    id: "jito-sol",
    protocol: "jito",
    name: "JitoSOL Liquid Staking",
    asset: "SOL",
    apy: 7.85,
    tvlUsd: 2_100_000_000,
    riskScore: 92,
    liquidityScore: 95,
    type: "lst",
    url: "https://www.jito.network/",
    lastUpdated: Date.now(),
  },
  {
    id: "marinade-msol",
    protocol: "marinade",
    name: "Marinade mSOL",
    asset: "SOL",
    apy: 7.4,
    tvlUsd: 1_400_000_000,
    riskScore: 90,
    liquidityScore: 93,
    type: "lst",
    url: "https://marinade.finance/",
    lastUpdated: Date.now(),
  },
  {
    id: "kamino-usdc",
    protocol: "kamino",
    name: "Kamino USDC Vault",
    asset: "USDC",
    apy: 8.2,
    tvlUsd: 450_000_000,
    riskScore: 85,
    liquidityScore: 88,
    type: "vault",
    url: "https://app.kamino.finance/",
    lastUpdated: Date.now(),
  },
  {
    id: "marginfi-usdc",
    protocol: "marginfi",
    name: "MarginFi USDC Lending",
    asset: "USDC",
    apy: 6.9,
    tvlUsd: 320_000_000,
    riskScore: 82,
    liquidityScore: 85,
    type: "lending",
    url: "https://app.marginfi.com/",
    lastUpdated: Date.now(),
  },
  {
    id: "drift-usdc",
    protocol: "drift",
    name: "Drift USDC Vault",
    asset: "USDC",
    apy: 9.1,
    tvlUsd: 180_000_000,
    riskScore: 78,
    liquidityScore: 80,
    type: "vault",
    url: "https://app.drift.trade/",
    lastUpdated: Date.now(),
  },
  {
    id: "kamino-sol",
    protocol: "kamino",
    name: "Kamino SOL Multiply",
    asset: "SOL",
    apy: 11.5,
    tvlUsd: 95_000_000,
    riskScore: 65,
    liquidityScore: 75,
    type: "vault",
    url: "https://app.kamino.finance/",
    lastUpdated: Date.now(),
  },
  {
    id: "raydium-sol-usdc",
    protocol: "raydium",
    name: "Raydium SOL-USDC CLMM",
    asset: "SOL-USDC",
    apy: 18.4,
    tvlUsd: 45_000_000,
    riskScore: 55,
    liquidityScore: 70,
    type: "lp",
    url: "https://raydium.io/",
    lastUpdated: Date.now(),
  },
  {
    id: "meteora-usdc",
    protocol: "meteora",
    name: "Meteora USDC Dynamic Vault",
    asset: "USDC",
    apy: 12.8,
    tvlUsd: 65_000_000,
    riskScore: 70,
    liquidityScore: 78,
    type: "vault",
    url: "https://app.meteora.ag/",
    lastUpdated: Date.now(),
  },
];

export class YieldScanner {
  private cache: YieldOpportunity[] = [];
  private lastFetch = 0;
  private cacheTtlMs = 5 * 60 * 1000; // 5 minutes

  async scan(): Promise<YieldOpportunity[]> {
    const now = Date.now();
    if (this.cache.length && now - this.lastFetch < this.cacheTtlMs) {
      logger.scan("Using cached yield data");
      return this.cache;
    }

    logger.scan("Scanning Solana yield opportunities...");

    try {
      // Attempt live DefiLlama fetch filtered to Solana
      const { data } = await axios.get(DEFILLAMA_YIELDS, { timeout: 12_000 });
      const solanaPools = (data.data || [])
        .filter((p: any) => p.chain === "Solana" && p.apy > 0 && p.tvlUsd > 1_000_000)
        .slice(0, 40)
        .map((p: any): YieldOpportunity => {
          const protocol = this.mapProtocol(p.project);
          return {
            id: `${protocol}-${p.pool || p.symbol}`.toLowerCase().replace(/\s+/g, "-"),
            protocol,
            name: `${p.project} ${p.symbol || ""}`.trim(),
            asset: (p.symbol || "UNKNOWN").split("-")[0] || "UNKNOWN",
            apy: Number(p.apy?.toFixed(2) || 0),
            tvlUsd: Number(p.tvlUsd || 0),
            riskScore: this.estimateRiskScore(p),
            liquidityScore: this.estimateLiquidityScore(p.tvlUsd),
            type: this.inferType(p),
            url: p.url,
            lastUpdated: now,
          };
        });

      if (solanaPools.length > 5) {
        this.cache = solanaPools;
        this.lastFetch = now;
        logger.success(`Fetched ${solanaPools.length} live opportunities from DefiLlama`);
        return solanaPools;
      }
    } catch (err: any) {
      logger.warn(`Live scan failed (${err.message}). Falling back to curated data.`);
    }

    // Fallback curated high-quality opportunities
    this.cache = FALLBACK_OPPORTUNITIES.map((o) => ({
      ...o,
      lastUpdated: now,
    }));
    this.lastFetch = now;
    logger.success(`Using ${this.cache.length} curated opportunities`);
    return this.cache;
  }

  private mapProtocol(project: string): Protocol {
    const p = (project || "").toLowerCase();
    if (p.includes("jito")) return "jito";
    if (p.includes("marinade")) return "marinade";
    if (p.includes("kamino")) return "kamino";
    if (p.includes("marginfi") || p.includes("margin")) return "marginfi";
    if (p.includes("drift")) return "drift";
    if (p.includes("raydium")) return "raydium";
    if (p.includes("orca")) return "orca";
    if (p.includes("meteora")) return "meteora";
    return "kamino"; // default bucket
  }

  private estimateRiskScore(p: any): number {
    let score = 70;
    const tvl = p.tvlUsd || 0;
    if (tvl > 500_000_000) score += 15;
    else if (tvl > 100_000_000) score += 10;
    else if (tvl > 20_000_000) score += 5;
    else score -= 10;

    // Prefer known blue-chip protocols
    const project = (p.project || "").toLowerCase();
    if (["jito", "marinade", "kamino", "marginfi"].some((x) => project.includes(x))) {
      score += 10;
    }

    // Penalize very high APY (often higher risk)
    if (p.apy > 30) score -= 20;
    else if (p.apy > 20) score -= 10;

    return Math.max(20, Math.min(98, score));
  }

  private estimateLiquidityScore(tvl: number): number {
    if (tvl > 1_000_000_000) return 95;
    if (tvl > 300_000_000) return 88;
    if (tvl > 50_000_000) return 78;
    if (tvl > 10_000_000) return 65;
    return 45;
  }

  private inferType(p: any): YieldOpportunity["type"] {
    const project = (p.project || "").toLowerCase();
    const symbol = (p.symbol || "").toLowerCase();
    if (project.includes("jito") || project.includes("marinade") || symbol.includes("sol")) {
      return "lst";
    }
    if (project.includes("raydium") || project.includes("orca") || project.includes("meteora")) {
      return "lp";
    }
    if (p.poolMeta?.includes("vault") || project.includes("kamino")) return "vault";
    return "lending";
  }
}

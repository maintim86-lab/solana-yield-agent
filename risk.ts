import { YieldOpportunity, ScoredOpportunity, RiskLevel, AgentConfig } from "./types.js";

/**
 * Risk-adjusted scoring engine.
 * Higher score = better opportunity for the chosen risk profile.
 */
export class RiskEngine {
  constructor(private config: AgentConfig) {}

  score(opportunities: YieldOpportunity[]): ScoredOpportunity[] {
    return opportunities
      .map((opp) => this.scoreOne(opp))
      .sort((a, b) => b.score - a.score);
  }

  private scoreOne(opp: YieldOpportunity): ScoredOpportunity {
    const reasons: string[] = [];
    let adjustedApy = opp.apy;

    // Risk penalty / premium based on profile
    const riskWeight = this.getRiskWeight();
    const riskPenalty = ((100 - opp.riskScore) / 100) * riskWeight;
    adjustedApy = adjustedApy * (1 - riskPenalty);

    // Liquidity bonus
    const liqBonus = (opp.liquidityScore / 100) * 1.5;
    adjustedApy += liqBonus;

    // TVL size preference (diminishing returns)
    if (opp.tvlUsd > 200_000_000) {
      adjustedApy += 0.8;
      reasons.push("Large TVL (>$200M)");
    } else if (opp.tvlUsd < 20_000_000) {
      adjustedApy -= 1.5;
      reasons.push("Low TVL – higher exit risk");
    }

    // Type preferences by risk level
    if (this.config.riskLevel === "conservative") {
      if (opp.type === "lst" || opp.type === "lending") {
        adjustedApy += 1.2;
        reasons.push("Preferred type for conservative profile");
      }
      if (opp.type === "lp") {
        adjustedApy -= 3;
        reasons.push("LP discouraged in conservative mode");
      }
    } else if (this.config.riskLevel === "aggressive") {
      if (opp.type === "lp" || opp.apy > 12) {
        adjustedApy += 2;
        reasons.push("High-yield / LP favored in aggressive mode");
      }
    }

    // Final composite score
    // Weight: 60% adjusted APY, 25% riskScore, 15% liquidity
    const score =
      adjustedApy * 0.6 +
      (opp.riskScore / 10) * 0.25 +
      (opp.liquidityScore / 10) * 0.15;

    if (opp.riskScore >= 85) reasons.push("High protocol safety score");
    if (opp.apy > 15) reasons.push("Elevated headline APY – verify sustainability");

    return {
      ...opp,
      adjustedApy: Number(adjustedApy.toFixed(2)),
      score: Number(score.toFixed(3)),
      reasons,
    };
  }

  private getRiskWeight(): number {
    switch (this.config.riskLevel) {
      case "conservative":
        return 0.55; // heavy penalty on risk
      case "aggressive":
        return 0.15;
      default:
        return 0.35;
    }
  }

  /** Simple allocation check */
  canAllocate(
    currentAllocationPct: number,
    proposedUsd: number,
    totalPortfolioUsd: number
  ): boolean {
    if (totalPortfolioUsd <= 0) return true;
    const newPct = ((currentAllocationPct / 100) * totalPortfolioUsd + proposedUsd) / totalPortfolioUsd * 100;
    return newPct <= this.config.maxAllocationPct;
  }
}

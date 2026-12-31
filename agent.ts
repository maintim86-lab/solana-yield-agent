import { YieldScanner } from "./scanner.js";
import { RiskEngine } from "./risk.js";
import { Executor } from "./executor.js";
import {
  AgentConfig,
  AgentDecision,
  AgentState,
  ScoredOpportunity,
  PortfolioPosition,
} from "./types.js";
import { logger } from "./utils/logger.js";

/**
 * Core autonomous Yield Agent.
 *
 * Loop:
 * 1. Scan yields
 * 2. Score risk-adjusted
 * 3. Compare vs current positions
 * 4. Decide (hold / rebalance / enter)
 * 5. Execute or simulate
 */
export class YieldAgent {
  private scanner: YieldScanner;
  private risk: RiskEngine;
  private executor: Executor;
  private state: AgentState;
  private config: AgentConfig;

  // Simulated portfolio for demo (replace with real position tracking)
  private simulatedPositions: PortfolioPosition[] = [
    {
      opportunityId: "jito-sol",
      protocol: "jito",
      asset: "SOL",
      amount: 10,
      valueUsd: 1800, // approximate
      entryApy: 7.5,
      currentApy: 7.85,
      pnlPct: 0.4,
    },
  ];

  constructor(config: AgentConfig) {
    this.config = config;
    this.scanner = new YieldScanner();
    this.risk = new RiskEngine(config);
    this.executor = new Executor(config);
    this.state = {
      lastScan: 0,
      positions: this.simulatedPositions,
      totalValueUsd: this.simulatedPositions.reduce((s, p) => s + p.valueUsd, 0),
      decisions: [],
      isRunning: false,
    };
  }

  async runOnce(scanOnly = false): Promise<void> {
    logger.header("Solana Yield Agent – Cycle");

    // 1. Scan
    const raw = await this.scanner.scan();
    const scored = this.risk.score(raw);

    this.printTopOpportunities(scored.slice(0, 8));

    if (scanOnly) return;

    // 2. Decide
    const decision = this.makeDecision(scored);
    this.state.decisions.push(decision);
    this.state.lastScan = Date.now();

    // 3. Act
    await this.executeDecision(decision);
  }

  private makeDecision(scored: ScoredOpportunity[]): AgentDecision {
    if (scored.length === 0) {
      return {
        action: "hold",
        reason: "No opportunities found",
        confidence: 1,
      };
    }

    const best = scored[0];
    const current = this.state.positions[0]; // simplified single-position model

    // No current position → enter best
    if (!current) {
      return {
        action: "enter",
        to: best,
        amountUsd: 500, // example size
        reason: `Entering top opportunity: ${best.name} (${best.adjustedApy}% adj. APY)`,
        confidence: 0.85,
      };
    }

    // Find current opportunity in scored list
    const currentScored = scored.find((s) => s.id === current.opportunityId);
    const currentAdj = currentScored?.adjustedApy ?? current.currentApy;

    const delta = best.adjustedApy - currentAdj;

    if (delta >= this.config.minApyDelta) {
      // Check allocation limits
      const canMove = this.risk.canAllocate(
        100, // currently 100% in one position for simplicity
        current.valueUsd * 0.5,
        this.state.totalValueUsd
      );

      if (canMove) {
        return {
          action: "rebalance",
          from: currentScored || {
            ...best,
            id: current.opportunityId,
            adjustedApy: currentAdj,
            score: 0,
            reasons: [],
          },
          to: best,
          amountUsd: current.valueUsd * 0.6, // move 60%
          reason: `Better opportunity found. ΔAPY = +${delta.toFixed(2)}% (threshold ${this.config.minApyDelta}%)`,
          confidence: Math.min(0.95, 0.6 + delta / 10),
        };
      }
    }

    return {
      action: "hold",
      reason: `Current position still competitive (ΔAPY ${delta.toFixed(2)}% < ${this.config.minApyDelta}% threshold)`,
      confidence: 0.7,
    };
  }

  private async executeDecision(decision: AgentDecision) {
    logger.decision(`Decision: ${decision.action.toUpperCase()} – ${decision.reason}`);
    logger.info(`Confidence: ${(decision.confidence * 100).toFixed(0)}%`);

    switch (decision.action) {
      case "hold":
        await this.executor.hold(decision.reason);
        break;
      case "rebalance":
      case "enter":
        if (decision.to) {
          const result = await this.executor.rebalance(
            decision.from || decision.to,
            decision.to,
            decision.amountUsd || 100
          );
          if (result.success) {
            logger.success(result.message);
            // Update simulated state
            if (decision.action === "rebalance" && decision.to) {
              this.simulatedPositions = [
                {
                  opportunityId: decision.to.id,
                  protocol: decision.to.protocol,
                  asset: decision.to.asset,
                  amount: (decision.amountUsd || 100) / 180, // rough SOL price
                  valueUsd: decision.amountUsd || 100,
                  entryApy: decision.to.apy,
                  currentApy: decision.to.apy,
                  pnlPct: 0,
                },
              ];
              this.state.positions = this.simulatedPositions;
            }
          } else {
            logger.error(result.message);
          }
        }
        break;
      default:
        logger.warn(`Unhandled action: ${decision.action}`);
    }
  }

  private printTopOpportunities(list: ScoredOpportunity[]) {
    logger.header("Top Risk-Adjusted Opportunities");
    console.table(
      list.map((o, i) => ({
        Rank: i + 1,
        Protocol: o.protocol,
        Name: o.name.slice(0, 32),
        APY: `${o.apy.toFixed(2)}%`,
        "Adj APY": `${o.adjustedApy.toFixed(2)}%`,
        Risk: o.riskScore,
        TVL: `$${(o.tvlUsd / 1e6).toFixed(1)}M`,
        Score: o.score,
      }))
    );
  }

  async startLoop() {
    this.state.isRunning = true;
    logger.success(
      `Agent started in ${this.config.mode.toUpperCase()} mode | Risk: ${this.config.riskLevel} | Interval: ${this.config.loopIntervalMinutes}m`
    );

    // First run immediately
    await this.runOnce();

    // Then schedule
    const intervalMs = this.config.loopIntervalMinutes * 60 * 1000;
    setInterval(async () => {
      if (!this.state.isRunning) return;
      try {
        await this.runOnce();
      } catch (err: any) {
        logger.error(`Loop error: ${err.message}`);
      }
    }, intervalMs);
  }

  stop() {
    this.state.isRunning = false;
    logger.warn("Agent stopped");
  }

  getState(): AgentState {
    return this.state;
  }
}

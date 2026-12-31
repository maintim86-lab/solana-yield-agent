import dotenv from "dotenv";
import { AgentConfig, RiskLevel } from "../types.js";

dotenv.config();

export function loadConfig(): AgentConfig {
  const mode = (process.env.MODE || "simulate") as "simulate" | "live";
  const riskLevel = (process.env.RISK_LEVEL || "medium") as RiskLevel;

  return {
    mode,
    riskLevel,
    minApyDelta: parseFloat(process.env.MIN_APY_DELTA || "1.5"),
    maxAllocationPct: parseFloat(process.env.MAX_ALLOCATION_PCT || "40"),
    loopIntervalMinutes: parseInt(process.env.LOOP_INTERVAL_MINUTES || "30", 10),
    rpcUrl: process.env.RPC_URL || "https://api.mainnet-beta.solana.com",
    privateKey: process.env.PRIVATE_KEY || undefined,
  };
}

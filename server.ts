import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { loadConfig } from "./utils/config.js";
import { YieldAgent } from "./agent.js";
import { YieldScanner } from "./scanner.js";
import { RiskEngine } from "./risk.js";
import { logger } from "./utils/logger.js";
import type { AgentConfig, RiskLevel } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static dashboard
const publicPath = path.join(__dirname, "..", "public");
app.use(express.static(publicPath));

// Shared agent instance (single process)
let config = loadConfig();
let agent = new YieldAgent(config);
const scanner = new YieldScanner();

// ---------- API Routes ----------

/** Health check for Railway */
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "solana-yield-agent", timestamp: Date.now() });
});

/** Current agent / server status */
app.get("/api/status", (_req, res) => {
  const state = agent.getState();
  res.json({
    mode: config.mode,
    riskLevel: config.riskLevel,
    isRunning: state.isRunning,
    lastScan: state.lastScan,
    positions: state.positions,
    totalValueUsd: state.totalValueUsd,
    recentDecisions: state.decisions.slice(-5),
    uptime: process.uptime(),
  });
});

/** Scan + score opportunities (does not execute) */
app.get("/api/scan", async (req, res) => {
  try {
    const risk = (req.query.risk as RiskLevel) || config.riskLevel;
    const tempConfig: AgentConfig = { ...config, riskLevel: risk };
    const riskEngine = new RiskEngine(tempConfig);

    const raw = await scanner.scan();
    const scored = riskEngine.score(raw);

    res.json({
      success: true,
      count: scored.length,
      riskLevel: risk,
      opportunities: scored.slice(0, 20),
      scannedAt: Date.now(),
    });
  } catch (err: any) {
    logger.error(`Scan API error: ${err.message}`);
    res.status(500).json({ success: false, error: err.message });
  }
});

/** Run one full agent cycle (scan → decide → execute/simulate) */
app.post("/api/run", async (req, res) => {
  try {
    const { risk, mode } = req.body || {};

    if (risk && ["conservative", "medium", "aggressive"].includes(risk)) {
      config.riskLevel = risk;
    }
    if (mode && ["simulate", "live"].includes(mode)) {
      config.mode = mode;
    }

    // Recreate agent with possibly updated config
    agent = new YieldAgent(config);

    // Capture console-style output is harder; we just run and return state
    await agent.runOnce(false);

    const state = agent.getState();
    const lastDecision = state.decisions[state.decisions.length - 1] || null;

    res.json({
      success: true,
      mode: config.mode,
      riskLevel: config.riskLevel,
      decision: lastDecision,
      positions: state.positions,
      totalValueUsd: state.totalValueUsd,
      timestamp: Date.now(),
    });
  } catch (err: any) {
    logger.error(`Run API error: ${err.message}`);
    res.status(500).json({ success: false, error: err.message });
  }
});

/** Update runtime config (risk / mode) */
app.post("/api/config", (req, res) => {
  const { risk, mode } = req.body || {};
  if (risk && ["conservative", "medium", "aggressive"].includes(risk)) {
    config.riskLevel = risk;
  }
  if (mode && ["simulate", "live"].includes(mode)) {
    config.mode = mode;
  }
  agent = new YieldAgent(config);
  res.json({ success: true, config: { mode: config.mode, riskLevel: config.riskLevel } });
});

// Fallback: serve index.html for SPA-style routing
app.get("*", (_req, res) => {
  res.sendFile(path.join(publicPath, "index.html"));
});

// ---------- Start ----------
app.listen(PORT, () => {
  logger.success(`🌊 Solana Yield Agent dashboard running on port ${PORT}`);
  logger.info(`Mode: ${config.mode} | Risk: ${config.riskLevel}`);
  logger.info(`Open http://localhost:${PORT}`);
});

#!/usr/bin/env node
import { Command } from "commander";
import { loadConfig } from "./utils/config.js";
import { YieldAgent } from "./agent.js";
import { logger } from "./utils/logger.js";

const program = new Command();

program
  .name("solana-yield-agent")
  .description("Autonomous DeFi yield optimizer agent on Solana")
  .version("1.0.0");

program
  .option("--scan-only", "Only scan and rank opportunities, do not decide/execute")
  .option("--simulate", "Force simulation mode")
  .option("--loop", "Run continuously on the configured interval")
  .option("--risk <level>", "Override risk level: conservative | medium | aggressive")
  .parse(process.argv);

const opts = program.opts();

async function main() {
  const config = loadConfig();

  if (opts.simulate) config.mode = "simulate";
  if (opts.risk) config.riskLevel = opts.risk;

  logger.header("🌊 Solana Yield Agent v1.0");
  logger.info(`Mode: ${config.mode} | Risk: ${config.riskLevel} | RPC: ${config.rpcUrl.slice(0, 40)}...`);

  const agent = new YieldAgent(config);

  if (opts.loop) {
    await agent.startLoop();
    // Keep process alive
    process.on("SIGINT", () => {
      agent.stop();
      process.exit(0);
    });
  } else {
    await agent.runOnce(opts.scanOnly);
    process.exit(0);
  }
}

main().catch((err) => {
  logger.error(err.message || err);
  process.exit(1);
});

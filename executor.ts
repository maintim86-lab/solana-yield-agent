import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  VersionedTransaction,
} from "@solana/web3.js";
import bs58 from "bs58";
import axios from "axios";
import { AgentConfig, ScoredOpportunity } from "./types.js";
import { logger } from "./utils/logger.js";

/**
 * Execution layer.
 * - In simulate mode: only logs intended actions.
 * - In live mode: builds Jupiter swap transactions (user must still sign / or agent signs if key provided).
 *
 * NOTE: Full deposit into Kamino/MarginFi vaults requires protocol-specific SDKs.
 * This starter focuses on SOL ↔ USDC routing + LST swaps via Jupiter as the most universal primitive.
 * Extend with Kamino SDK, Marginfi SDK, etc. for full vault deposits.
 */
export class Executor {
  private connection: Connection;
  private keypair: Keypair | null = null;

  constructor(private config: AgentConfig) {
    this.connection = new Connection(config.rpcUrl, "confirmed");

    if (config.privateKey && config.mode === "live") {
      try {
        this.keypair = Keypair.fromSecretKey(bs58.decode(config.privateKey));
        logger.success(`Loaded wallet: ${this.keypair.publicKey.toBase58()}`);
      } catch (e) {
        logger.error("Invalid PRIVATE_KEY. Falling back to simulate mode.");
        this.config.mode = "simulate";
      }
    }
  }

  async getBalance(): Promise<{ sol: number; address?: string }> {
    if (!this.keypair) return { sol: 0 };
    const bal = await this.connection.getBalance(this.keypair.publicKey);
    return {
      sol: bal / 1e9,
      address: this.keypair.publicKey.toBase58(),
    };
  }

  /**
   * Simulate or execute a rebalance via Jupiter quote + swap.
   * For educational / starter purposes – always review transactions.
   */
  async rebalance(
    from: ScoredOpportunity,
    to: ScoredOpportunity,
    amountUsd: number
  ): Promise<{ success: boolean; txid?: string; message: string }> {
    const msg = `Rebalance $${amountUsd.toFixed(2)} from ${from.name} → ${to.name}`;

    if (this.config.mode === "simulate") {
      logger.decision(`[SIMULATE] ${msg}`);
      logger.info(`  Expected APY improvement: ${(to.adjustedApy - from.adjustedApy).toFixed(2)}%`);
      return {
        success: true,
        message: `Simulated: ${msg}`,
      };
    }

    if (!this.keypair) {
      return { success: false, message: "No keypair loaded for live mode" };
    }

    try {
      // Example: SOL → USDC route (extend with real token mints)
      // In production map opportunity.asset → actual mint addresses
      const inputMint = "So11111111111111111111111111111111111111112"; // wSOL
      const outputMint = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"; // USDC

      const amountLamports = Math.floor(amountUsd * 1e6); // rough, assumes ~$1 stable

      const quoteUrl = `${process.env.JUPITER_API || "https://quote-api.jup.ag/v6"}/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${amountLamports}&slippageBps=50`;

      const { data: quote } = await axios.get(quoteUrl);

      if (!quote || !quote.routePlan) {
        return { success: false, message: "No Jupiter route found" };
      }

      // Get serialized transaction
      const { data: swap } = await axios.post(
        `${process.env.JUPITER_API || "https://quote-api.jup.ag/v6"}/swap`,
        {
          quoteResponse: quote,
          userPublicKey: this.keypair.publicKey.toBase58(),
          wrapAndUnwrapSol: true,
          dynamicComputeUnitLimit: true,
        }
      );

      const swapTransactionBuf = Buffer.from(swap.swapTransaction, "base64");
      const transaction = VersionedTransaction.deserialize(swapTransactionBuf);
      transaction.sign([this.keypair]);

      const txid = await this.connection.sendTransaction(transaction, {
        skipPreflight: false,
        maxRetries: 3,
      });

      logger.success(`Live swap submitted: ${txid}`);
      return {
        success: true,
        txid,
        message: `Executed: ${msg} | tx: ${txid}`,
      };
    } catch (err: any) {
      logger.error(`Execution failed: ${err.message}`);
      return { success: false, message: err.message };
    }
  }

  async hold(reason: string) {
    logger.decision(`[HOLD] ${reason}`);
  }
}

# solana-yield-agent

**Autonomous AI agent for auto-compounding yields on Solana DeFi protocols – built for TokenTon'26**

An autonomous agent that monitors Solana yield opportunities, scores them by risk-adjusted APY, decides when to rebalance or compound, and can execute via Jupiter — with a live web dashboard deployable on Railway.

---

## What it solves

- **The problem:** Manual yield farming on Solana is slow, error-prone, and misses real-time opportunities across Kamino, Jito, Marinade, MarginFi, Drift, Raydium, Meteora, etc.
- **The fix:** An autonomous agent that continuously scans pools, ranks them with a risk engine, decides optimal actions, and executes (or simulates) rebalances with low fees.
- **Key features:**
  - Real-time pool monitoring and yield analysis (DefiLlama + curated fallbacks)
  - Risk-adjusted scoring engine (conservative / medium / aggressive profiles)
  - AI-assisted decision loop for compounding & rebalancing
  - Seamless routing via Jupiter Aggregator
  - Full web dashboard (run cycles, view rankings, activity log)
  - One-click deploy to Railway as a GitHub web app
  - Simulation mode by default (safe for demos)

---

## Tech Stack

| Layer | Stack |
|-------|--------|
| **Chain** | Solana (mainnet-ready, simulation-first) |
| **Agent core** | TypeScript, Node.js ≥18 |
| **Yield data** | DefiLlama yields API + curated high-TVL opportunities |
| **Execution** | Jupiter Aggregator API (swaps / routing) |
| **Web UI** | Vanilla HTML/CSS/JS dashboard served by Express |
| **Deploy** | Railway (Nixpacks) · GitHub integration |
| **Optional AI** | Ready for Groq / OpenAI decision explanations |

**Integrations:** Jupiter Aggregator, DefiLlama, Helius-compatible RPC, Solana web3.js

---

## Live Links (for TokenTon'26 judges)

- **Demo Website:** `https://your-app.up.railway.app` ← update after deploy
- **GitHub Repo:** `https://github.com/maintim86-lab/solana-yield-agent`
- **Health check:** `https://your-app.up.railway.app/health`
- **Demo Video:** _(add your Loom / YouTube link here)_

---

## How to Run Locally

### Prerequisites
- Node.js ≥ 18
- npm (or yarn / pnpm)

### Setup & Run

```bash
# Clone
git clone https://github.com/maintim86-lab/solana-yield-agent.git
cd solana-yield-agent

# Install (also builds TypeScript via postinstall)
npm install

# Configure
cp .env.example .env
# Keep MODE=simulate and leave PRIVATE_KEY empty for safety

# Start the web dashboard + API
npm run dev
# → http://localhost:3000
```

### CLI commands

```bash
npm run cli -- --scan-only   # scan & rank only
npm run cli -- --simulate    # one full cycle in simulation
npm run agent                # continuous loop
```

---

## Deploy to Railway (GitHub web app)

1. Push this repository to GitHub (`maintim86-lab/solana-yield-agent`)
2. Go to [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo**
3. Select the repo — Railway auto-detects Node.js
4. It runs `npm install` → builds TypeScript → `npm start`
5. Optional environment variables in Railway dashboard:
   ```
   MODE=simulate
   RISK_LEVEL=medium
   RPC_URL=https://api.mainnet-beta.solana.com
   # PRIVATE_KEY=   ← leave empty unless you intentionally go live
   ```
6. **Settings → Networking** → Generate public domain

Your live dashboard will be available at:
`https://<your-service>.up.railway.app`

---

## Configuration (`.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `RPC_URL` | Solana RPC endpoint | public mainnet |
| `PRIVATE_KEY` | Base58 private key (live mode only) | empty |
| `MODE` | `simulate` or `live` | `simulate` |
| `RISK_LEVEL` | `conservative` / `medium` / `aggressive` | `medium` |
| `MIN_APY_DELTA` | Min adjusted-APY improvement to rebalance | `1.5` |
| `MAX_ALLOCATION_PCT` | Max % of portfolio in one strategy | `40` |
| `LOOP_INTERVAL_MINUTES` | Agent wake-up interval | `30` |
| `PORT` | Server port (Railway sets this automatically) | `3000` |

---

## Architecture

```
src/
├── server.ts         # Express API + static dashboard (Railway entry)
├── index.ts          # CLI entry
├── agent.ts          # Core decision loop
├── scanner.ts        # Yield data ingestion
├── risk.ts           # Risk-adjusted scoring engine
├── executor.ts       # Simulation + Jupiter execution
├── types.ts
└── utils/
public/
└── index.html        # Live dashboard UI
railway.toml          # Railway build & health-check config
```

### Decision flow
1. **Scan** → fetch live (or curated) opportunities  
2. **Score** → risk-adjusted APY + composite score  
3. **Compare** → against current positions  
4. **Decide** → hold / enter / rebalance if ΔAPY ≥ threshold  
5. **Execute** → log (simulate) or build + send Jupiter transaction (live)

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Railway health check |
| GET | `/api/status` | Agent state & recent decisions |
| GET | `/api/scan?risk=medium` | Ranked opportunities |
| POST | `/api/run` | Full agent cycle |
| POST | `/api/config` | Update risk / mode at runtime |

---

## Safety Notes

- Starts in **simulate** mode — no real funds move.
- Never commit a real `PRIVATE_KEY`.
- Live mode can move real funds — review every transaction.
- Yields are variable. Smart-contract and protocol risks remain.
- This is starter / educational software built for TokenTon'26, not financial advice.

---

## License

MIT © 2026 maintim86-lab

---

## Roadmap

- [x] Risk-adjusted yield scanner
- [x] Decision engine + simulation
- [x] Web dashboard + Express API
- [x] Railway / GitHub deploy ready
- [ ] Full Kamino / MarginFi position management
- [ ] On-chain agent program (Anchor)
- [ ] Groq / OpenAI natural-language decision explanations
- [ ] Telegram / Discord alerts

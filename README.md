# Exit Liquidity X-Ray

> **Connect a Solana wallet and see what your portfolio is actually worth if you sold it today — not the number your tracker shows.**

Built for the **Long Tail: A Solana Hackathon** by CoinGecko API × Superteam, in the **Trading & Financial Markets with CoinGecko Data** track. Build window 1–15 Dec 2026.

**Live app:** https://exit-liquidity-xray.vercel.app  
**Demo video:** [`app/docs/demo-v3.mp4`](app/docs/demo-v3.mp4) (1:48, natural voiceover, subtitles)  
**Analyzer:** https://exit-liquidity-xray.vercel.app/#/analyze

---

## The problem

Portfolio trackers mark a position at the last trade. That price is only valid for small sells. A $300,000 position in a shallow pool cannot exit at the mark: a live Jupiter route on TRUMP showed roughly **32% price impact**, while $100,000 of SOL cost about **0.01%**. Pool TVL is not executable depth.

Exit Liquidity X-Ray answers two questions:

1. **What would my portfolio actually return if I sold it now?**
2. **If I need $X in cash, which bags should I sell first?**

The sample portfolio shows paper **$750,000** versus realizable **~$675,000** — an exit cost near **10%** before a single token is sold.

---

## What it does

- **Three real screens:** landing (`/`), working analyzer (`#/analyze`) and methodology (`#/method`).
- **Three analysis modes:** sample portfolio, Solana wallet (paste address or connect Phantom), or a single token mint at a chosen USD size.
- **Portfolio summary:** paper value, realizable value, 50%-depth conservative case, live executable quote, exit cost and share that can exit within 2% impact.
- **Per-token detail:** exit curve versus position size, deepest pools, DEX fees, holder concentration, GT score, mint/freeze authority and risk flags.
- **Capital-raising plan:** enter an amount, and the app sells chunks from the cheapest positions first. In the demo, raising $250,000 avoids the 69%-cost token entirely.
- **Share card:** download a PNG with the headline numbers and attribution.

---

## Quick start

No dependencies, no build step. Node 22+.

```bash
cd app
npm start          # http://localhost:3000
npm test           # 16 unit tests
```

The app works without a key using CoinGecko's public GeckoTerminal API, Solana public RPC and Jupiter prices. The header status pill shows the active data mode.

To use the Analyst plan:

```bash
cp .env.example .env
# set COINGECKO_API_KEY=...
npm start
```

With a key, wallet balances and token/pool/holder data come from `https://pro-api.coingecko.com/api/v3` using the `x-cg-pro-api-key` header. `.env` is gitignored; never commit a key.

---

## How CoinGecko API is used

CoinGecko data drives the product — the exit number cannot be produced without it.

| Product function | Endpoint | Plan |
|---|---|---|
| Wallet holdings on Solana | `/onchain/wallets/{address}/balances?networks=solana&sort=value_usd_desc` | Analyst |
| Token metadata, decimals, GT score, holders, top-10 concentration, mint/freeze authority | `/onchain/networks/solana/tokens/{mint}/info` | paid |
| Pool reserves, prices, 24h volume, DEX, pool age | `/onchain/networks/solana/tokens/{mint}/pools` | paid |
| Keyless fallback for market data | `https://api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}/pools` and `/info` | public |

Requests are cached by TTL (pools 5 min, token info 10 min, balances 90 s, quotes 30 s) with in-flight de-duplication to stay within rate limits.

---

## How Solana is used

- Connect **Phantom** (`window.solana.connect()`) or paste any Solana address.
- Read SPL Token and Token-2022 accounts from Solana mainnet RPC (or CoinGecko's Solana balances endpoint when keyed), plus native SOL, and rank the largest priced positions.
- Analyze real Solana DEX pools (Raydium, Orca, Meteora, PumpSwap, Pump.fun) with their actual fee tiers.
- Link every position to Solana Explorer.
- Cross-check the model with a live **Jupiter `/swap/v1/quote`** route to USDC.

---

## The model

Each pool is treated as a constant-product curve derived from indexed USD reserves and price. A sell is split into 400 chunks and routed to the pool with the best marginal USD output, net of the DEX fee.

Three figures are shown:

1. **Model** — full indexed depth.
2. **Conservative** — 50% haircut on sell-side reserves for concentrated/locked liquidity, fragmentation and MEV.
3. **Executable** — live Jupiter quote. The quote's price impact is backed out before comparing reference prices; if they differ by more than 20%, the quote is rejected and the UI explains why.

Quotes are point-in-time, not guarantees. CLMM/DLMM pools are not constant-product; reserves can be stale; priority fees and slippage are not fully modelled. **Not financial advice.** The full explanation is on the in-app Method screen.

---

## Demo

- **Video:** [`app/docs/demo-v3.mp4`](app/docs/demo-v3.mp4) — 1:48, recorded from the deployed app, natural neural voiceover with embedded English subtitles.
- **Script and voice notes:** [`app/docs/DEMO.md`](app/docs/DEMO.md)

Screenshots:

| | |
|---|---|
| [Landing](app/docs/01-landing.png) | [Portfolio results](app/docs/02-portfolio.png) |
| [Exit plan](app/docs/02b-exit-plan.png) | [Token detail](app/docs/03-token-detail.png) |
| [Mobile landing](app/docs/04-mobile-landing.png) | [Mobile results](app/docs/05-mobile-results.png) |

---

## Deployment

The app is Vercel-ready. `api/index.mjs` exports the same request handler used locally, and `vercel.json` rewrites all routes to it.

```bash
cd app
npx vercel login
npx vercel link
npx vercel env add COINGECKO_API_KEY production
npx vercel --prod
```

Set `COINGECKO_API_KEY` as a server-side environment variable. Without it, the public fallback still works.

---

## Verification

```bash
cd app && npm test     # 16/16 passing
```

The production deployment responds at `/api/health` with `dataMode: coingecko-analyst` when the key is configured, and sample analysis completes without fallback notices. Desktop and mobile browser checks report zero console errors.

---

## Submission answers

- **Track:** Trading & Financial Markets with CoinGecko Data.
- **One-line pitch:** Connect a Solana wallet and see what your portfolio is actually worth if you tried to sell it today.
- **What role does CoinGecko API play?** It supplies the wallet balances, token prices, DEX pool reserves and volume, and token security/holder data that drive every exit estimate; the product cannot render a number without it.
- **How does your project use Solana?** Phantom wallet connection, real SPL token balances on Solana mainnet, Solana DEX liquidity and fees, Explorer links, and a live Jupiter executable quote.

---

## Attribution & disclaimer

"Powered by CoinGecko" is shown prominently and linked in the app header, results footer, share card and this README. In keyless mode, "On-chain data by GeckoTerminal" is also shown and linked. Executable quotes come from Jupiter.

Estimates are point-in-time and may differ from actual execution. **Not financial advice.**

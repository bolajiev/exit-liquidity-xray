# Exit Liquidity X-Ray

> **Connect a Solana wallet and see what your portfolio is actually worth if you tried to sell it today — not the number your tracker shows.**

Built for the **Long Tail: A Solana Hackathon** by CoinGecko API × Superteam, in the **Trading & Financial Markets with CoinGecko Data** track. Build window 1–15 Dec 2026.

**Live app:** https://exit-liquidity-xray.vercel.app · **Repo:** https://github.com/bolajiev/exit-liquidity-xray · **Demo video:** [`docs/demo-v3.mp4`](docs/demo-v3.mp4)

## Why this idea

Portfolio trackers mark holdings at the last price. That price is only valid for small sells. A $300k position in a $4M pool cannot exit at the mark: our live check found a **32% executable price impact** on a $300k TRUMP sell, while the same size in SOL cost ~0.01%.

A competitive scan on 8 Dec (see [`../research/competitive-landscape.md`](../research/competitive-landscape.md)) found several other "what is my wallet really worth" entries, some with live demos and videos. So we lead with the **decision layer**: not just paper vs realizable value, but *"I need $X — which bags do I sell, in what order, and what do I actually receive?"* The exit plan greedily sells chunks from the cheapest positions first, skipping the 69%-cost token entirely in the demo. Still not an official prompt or Builder Kit reskin.

## Quick start

No dependencies, no build step, no key required.

```bash
cd app
npm start                 # http://localhost:3000
# or: PORT=3100 npm start
npm test                  # 16 unit tests
```

Open <http://localhost:3000> and click **Analyze sample portfolio** for a five-position demo. You can also paste any Solana wallet address, connect Phantom, or analyze a single token mint at a chosen USD size.

### Optional: CoinGecko Analyst key

```bash
cp .env.example .env
# set COINGECKO_API_KEY=...   (from https://tally.so/r/4arjxO)
npm start                     # loads .env automatically via --env-file-if-exists (Node 22.9+)
```

With a key, wallet balances and token/pool/holder data come from `https://pro-api.coingecko.com/api/v3` using the `x-cg-pro-api-key` header. Without one the app still works end to end via CoinGecko's public **GeckoTerminal** API, Solana public RPC, and Jupiter prices. The status pill in the header shows which mode is active. Set `DISABLE_JUPITER=1` to skip live executable quotes.

## Deploy to Vercel

The app is Vercel-ready: `api/index.mjs` exports the same `handleRequest` used locally, and `vercel.json` rewrites all routes to it.

```bash
cd app
npx vercel login          # one-time, needs a browser/account
npx vercel link
npx vercel env add COINGECKO_API_KEY production   # server-side only; never commit it
npx vercel --prod
```

Set `COINGECKO_API_KEY` in the Vercel project's environment variables. Leave `.env` out of git (it is gitignored). Without a key the deployed app still works via the public fallback. Hobby function duration is adequate for warm cached requests; the first cold sample analysis can take ~10s, so `vercel.json` requests 30s.

## How CoinGecko API is used

CoinGecko data is the core of the product, not decoration:

| Product function | Endpoint | Plan |
|---|---|---|
| Wallet holdings for a pasted/connected address | `/onchain/wallets/{address}/balances?networks=solana&sort=value_usd_desc` | Analyst |
| Token metadata, decimals, GT score, holders, top-10 concentration, mint/freeze authority | `/onchain/networks/solana/tokens/{mint}/info` | paid |
| Pool reserves, prices, volume, DEX, pool age | `/onchain/networks/solana/tokens/{mint}/pools` | paid |
| Keyless fallback for the same market data | `https://api.geckoterminal.com/api/v2/networks/solana/tokens/{mint}/pools` and `/info` | public |

All upstream calls are cached with a TTL (pools 5 min, token info 10 min, balances 90 s, quotes 30 s) and share in-flight requests, so a demo stays within rate limits.

## How Solana is used

- Paste any Solana address or connect **Phantom** (`window.solana.connect()`).
- Without a CoinGecko key, holdings are read live from Solana mainnet RPC via `getTokenAccountsByOwner` (SPL Token + Token-2022) plus native SOL, ranked with Jupiter's batched price API.
- Every position is a real SPL mint; token details link to Solana Explorer.
- A live **Jupiter `/swap/v1/quote`** to USDC is the executable reality check against the modeled exit.

## The model

For each pool `i`: constant-product reserves derived from indexed USD reserve and price, with the DEX's fee (0.05%–1%). A sell is split into 400 chunks; each chunk goes to the pool offering the best marginal USD output. Three numbers are shown:

1. **Model** — full indexed depth.
2. **Conservative** — 50% haircut on sell-side reserves (concentrated liquidity, locked liquidity, fragmentation, MEV).
3. **Executable** — live Jupiter quote. We back out the quote's price impact before comparing its reference price with ours; if they differ by >20% the quote is rejected and the UI explains why.

A quote is point-in-time, not a guarantee. CLMM/DLMM pools are not constant-product, reserves can be stale, and priority fees/slippage are not fully modeled. **Not financial advice.** See the in-app **Method** section.

### Capital-raising exit plan (decision layer)

Set a target USD amount and the app builds a liquidation plan from the displayed curves: it allocates the sell in chunks to whichever holding currently offers the best marginal realized USD, reports the receive amount, exit cost, shortfall and a per-token breakdown. `POST /api/exit-plan` runs the pure `lib/exit-plan.mjs` function; unit tests cover cheapest-first ordering, capacity limits and shortfall.

Demo: raising **$250,000** from the sample portfolio returns **$247,077** (1.17% cost) by selling SOL first (0.25% cost), then 25% of TRUMP, 76% of JUP and 15% of USELESS — and **none of geeg**, whose 69% model exit cost makes it the last resort. That is a decision competitors' "exit value" screens do not make.

## Verified results (8 Dec 2026, live public data)

Verified with a working **CoinGecko Analyst key** — all market data from `pro-api.coingecko.com`, no fallback notices. Representative run: paper **$750,000**, realizable **$675,860** (9.89% exit cost), conservative **$638,588**. Values move as pool data and quotes refresh.

| Token | Paper | Realizable | Executable | Model exit cost |
|---|---:|---:|---:|---:|
| TRUMP | $300,000 | $280,674 | $196,440 | 6.4% |
| USELESS | $250,000 | $230,906 | $226,829 | 7.6% |
| geeg | $50,000 | $15,503 | no route found | 69.0% |
| SOL | $100,000 | $99,749 | $99,785 | 0.25% |
| JUP | $50,000 | $49,028 | $49,651 | 1.94% |

Real-wallet check with Analyst balances: a 12-position wallet worth **$296.3M** produced a modeled exit cost of **5.14%**, with RAY/SLERF positions at ~29% and SOL at 2.5% — the portfolio-level contrast the product is built to surface.

**Demo video:** [`docs/demo-v3.mp4`](docs/demo-v3.mp4) (1:48, natural neural voiceover, subtitles, real browser footage). Script and voice notes: [`docs/DEMO.md`](docs/DEMO.md).

Screenshots (captured from the running app with headless Chromium, no browser errors):
[`docs/01-landing.png`](docs/01-landing.png) ·
[`docs/02-portfolio.png`](docs/02-portfolio.png) ·
[`docs/02b-exit-plan.png`](docs/02b-exit-plan.png) ·
[`docs/03-token-detail.png`](docs/03-token-detail.png) ·
[`docs/04-mobile-landing.png`](docs/04-mobile-landing.png) ·
[`docs/05-mobile-results.png`](docs/05-mobile-results.png).

The interface uses a light "liquidity depth" design: a serif editorial headline, a depth gauge that shows the realizable share of the portfolio, hairline-separated summary figures, and an inline expandable position drawer. It has three separate screens reached by hash routes: `#/` (landing, pitch only), `#/analyze` (the working dashboard) and `#/method` (methodology). It was redesigned on 9 Dec after feedback that the first version felt templated, gloomy, and like everything was crammed onto one landing page.

Enable Jupiter impact is what makes the TRUMP vs SOL contrast visceral: **32% vs 0.01%**. The demo script is: show the headline, run the sample, drill into geeg (thin pool, young tokens, 69% model cost), then click TRUMP and SOL to explain why TVL is not depth, finish on the Method page and share card.

## Submission answers (draft)

- **One-line pitch:** Connect a Solana wallet and see what your portfolio is actually worth if you tried to sell it today.
- **What role does CoinGecko API play?** It supplies the wallet balances, token prices, pool reserves/volume, and token security/holder data that drive the entire exit model; the product cannot render a number without it.
- **How does your project use Solana?** Solana wallet connection, real SPL mint balances from mainnet RPC (or CoinGecko's Solana balances endpoint), Solana DEX pool data, Solana Explorer links and Jupiter executable quotes.
- **Track:** Trading & Financial Markets only.

## Repo layout

```
server.mjs              HTTP server + API routes (no dependencies)
lib/analyzer.mjs        orchestration: sample / wallet / token modes
lib/data.mjs            CoinGecko Pro + GeckoTerminal + Solana RPC + Jupiter adapters
lib/exit-model.mjs      pure model, curve, summary, risk flags
lib/cache.mjs           TTL cache with in-flight de-duplication
lib/sample.mjs          demo portfolio + 1 Dec snapshot fallback
public/                 the web app (HTML/CSS/JS, no framework)
test/                   node:test unit tests
```

## Attribution & disclaimer

"Powered by CoinGecko" is shown prominently and linked in the header, results footer, share card and docs; in keyless mode "On-chain data by GeckoTerminal" is also shown and linked, per CoinGecko's attribution guide and API ToS. Executable quotes by Jupiter. Not financial advice. Estimates are point-in-time and may differ from actual execution.

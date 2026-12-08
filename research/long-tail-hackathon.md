# Long Tail Hackathon 2026 — Research Dossier

**Prepared:** 1 December 2026 · **Updated:** 8 December 2026 (official brief changed: five tracks, larger prizes)
**Question:** What can we realistically do with this hackathon, and what should we build?
**Primary sources:** [hackathon page](https://superteam.fun/earn/hackathon/long-tail), [track API](https://superteam.fun/api/hackathon/long-tail), [Builder Kit](https://faint-thicket-5vqq.here.now/), [CoinGecko endpoint overview](https://docs.coingecko.com/reference/endpoint-overview)

---

## 0. Bottom line

- This is a real, live 14-day Solana hackathon by **CoinGecko API × Superteam**: **$31,250 USDC + $90,432 in API plans + 8 Seeker phones**, **25 winners** (5 per track across 5 tracks), build **1–15 Dec 2026**, results **22 Dec**. A Seeker Mobile track was added after the original research.
- The best expected-value play for us is **Exit Liquidity X-Ray** in the **Trading & Financial Markets** track: connect a Solana wallet and show **what the portfolio is actually worth if you tried to sell it today**, not just its mark-to-market value.
- It is **not one of the 20 official prompts**, it puts CoinGecko data at the core, it is deterministic and judge-runnable, and our live spike already produced the headline insight: **a $10,000 position in a micro-cap token realized only ~$5,730 (42.7% exit cost)**, while a $10,000 deep-token position cost as little as 0.05%.
- The main risks are model accuracy at large size and 14-day scope. Both are manageable with a conservative model plus a **live Jupiter quote cross-check** (our model was within ~0.7 percentage points of Jupiter at $100k, and diverged sharply at $500k — which is itself a product insight).
- Manual blockers only the user can clear: **Superteam Earn account, Analyst key claim by 12 Dec, public GitHub repo, 3-minute demo video, X posts, final submission** (the listing is marked `HUMAN_ONLY`).

**Recommendation in one sentence:** build a polished, deterministic **Solana portfolio exit-liquidity analyzer** for the Trading track, with a shareable "paper value vs realizable value" card, and use the official recipes only as API references.

**Build status (8 Dec):** the MVP is implemented in [`../app/`](../app/README.md) — zero-dependency Node server, wallet/token/sample modes, exit curves, risk flags, share card, methodology, 16 passing unit tests, and all three API modes verified against live data. Deployed to https://exit-liquidity-xray.vercel.app with the Analyst key set server-side on Vercel; production `/api/health` reports `coingecko-analyst` and a live sample analysis returned zero notices.

---

## 1. What the hackathon actually is

| Fact | Detail |
|---|---|
| Name | Long Tail: A Solana Hackathon |
| Organisers | CoinGecko API + Superteam |
| Build window | **1–15 December 2026** |
| Submission deadline | **15 Dec 2026, 23:59:59 UTC** |
| Results | **22 Dec 2026** |
| Cash | **$31,250 USDC** |
| API plans | **$90,432** (one-year plans, not cash) |
| Devices | **8 Seeker phones** (Seeker Mobile track) |
| Total headline value | **$125,000+** |
| Tracks | 5 (Seeker Mobile added after 1 Dec) |
| Winners | **5 per track = 25 total** |
| Format | Remote, global, individuals or teams |
| Submission | Superteam Earn listing; public GitHub repo + ≤3-min demo video |
| Free API access | Analyst plan (500k calls, 500 RPM), free until **31 Dec 2026**, claim by **12 Dec 23:59 UTC** |
| Tagline | "From Bitcoin to tokenized stocks: build on Solana with data that covers the long tail." |

The page's current summary: **$31,250 in USDC, CoinGecko API plans worth $90,432 and 8 Seeker phones, across five tracks and 25 winners.** Every registered builder gets free Analyst access through [this form](https://tally.so/r/4arjxO).

### 1.1 The five tracks

| Track | Slug | Track lens (what judges emphasise) | Skills the listing asks for |
|---|---|---|---|
| **Trading & Financial Markets** | `long-tail-trading-and-financial-markets-with-coingecko-data` | "Are the numbers right, and is the risk handled?" | Backend, Frontend, Blockchain |
| **AI Agents** | `long-tail-ai-agents-with-coingecko-data` | "Does it act reliably on its own, and are its answers grounded in data?" | Backend, Blockchain, Other |
| **Consumer Apps** | `long-tail-consumer-apps-with-coingecko-data` | "Could someone new to crypto use it without help?" | Frontend, Mobile, Design, Blockchain |
| **Analytics, Data & Media** | `long-tail-analytics-data-and-media-with-coingecko-data` | "Is the insight original and accurate, and would people share it?" | Frontend, Design, Data Analytics, Content |
| **Seeker Mobile** *(added after 1 Dec)* | `long-tail-seeker-mobile-apps-with-coingecko-data` | "Does it only make sense on a phone, and would we want it in the dApp Store tomorrow?" | Mobile, Frontend, Blockchain |

### 1.2 The prize money, precisely

Each track has the same structure. The advertised "$27,310" is **total value**, not cash.

| Place | USDC | API plan | Total value |
|---|---:|---:|---:|
| 1st | $3,000 | 1-year Lite ($5,988) | **$8,988** |
| 2nd | $2,000 | 1-year Lite ($5,988) | **$7,988** |
| 3rd | $1,250 | 1-year Lite ($5,988) | **$7,238** |
| 4th | $0 | 1-year Analyst ($1,548) | **$1,548** |
| 5th | $0 | 1-year Analyst ($1,548) | **$1,548** |
| **Track total** | **$6,250** | **$21,060** | **$27,310** |

Across the four original tracks: **$25,000 cash + $84,240 plans**. Seeker Mobile adds **$6,250 cash + 8 devices ($4,000) + Analyst plans**, bringing the totals to **$31,250 cash + $90,432 plans + devices = $125,000+**. Only **top 3 per track** pay cash. 4th and 5th are plan/device-only. Plan prizes are applied to a CoinGecko account, not paid as cash or crypto. Seeker payouts require KYC with Solana Mobile.

**Implication:** aim top 3. A plan-only 4th/5th is a nice credential but not a payday.

---

## 2. Rules that shape the build

From the track descriptions and submission requirements:

1. **Built during the hackathon.** An existing project may enter only with a **new, clearly separate feature built from 1 Dec**, described in the README.
2. **One project, one track.** A team may enter several tracks with **different projects**, and can win once per track.
3. **CoinGecko API must be a core part of the product.** Other APIs are welcome, but the product cannot merely mention CoinGecko.
4. **Solana must be meaningful:** Solana onchain data, a wallet connection, a signed transaction, a payment, a Solana program, an Action or a Blink.
5. **No leaked keys.** `.env` + `.env.example`, `.gitignore`. Leaked keys or fabricated results remove an entry.
6. **Attribution:** "Data by CoinGecko API" wherever data is shown, per the [attribution guide](https://brand.coingecko.com/resources/attribution-guide).
7. **Submission package:** public GitHub repo, demo video ≤3 min (YouTube/Loom/X, public), project name + one-line pitch, "What role does CoinGecko API play?", "How does your project use Solana?", team X handles.
8. **README must include:** setup steps, `.env.example` (no real keys), "How CoinGecko API is used", "How Solana is used", 2–4 screenshots or GIFs, and for existing projects what was built from 1 Dec.
9. **Not considered:** slides/mockups/concept videos without a working build; a template or Builder Kit recipe with a new skin; one project in several tracks.
10. **Eligibility:** worldwide, subject to CoinGecko's [excluded countries list](https://support.coingecko.com/hc/en-us/articles/51759637961881-Excluded-Countries-List). The list includes Russia, Belarus, Iran, Cuba, Venezuela, Syria, North Korea, and others. Check before investing time.

**Operational note:** the Earn listing reports `agentAccess: "HUMAN_ONLY"`. An AI agent can research and build, but the **user must own the Earn account and press submit**. Plan for that handoff.

---

## 3. What the API actually gives us

### 3.1 Access

- **Plan:** Analyst, free until 31 Dec 2026, **500,000 calls, 500 RPM**. Claim by **12 Dec 23:59 UTC** via [tally.so/r/4arjxO](https://tally.so/r/4arjxO). The form asks for an Earn profile, so create that first.
- **Base URL:** `https://pro-api.coingecko.com/api/v3`
- **Auth header:** `x-cg-pro-api-key: YOUR_KEY`
- **Solana network ID:** `solana` in every `/onchain/networks/{network}/...` path.
- **Docs / SDKs:** [endpoint overview](https://docs.coingecko.com/reference/endpoint-overview), [TypeScript/Python SDKs](https://docs.coingecko.com/docs/sdk), [MCP + Agent Skill setup](https://docs.coingecko.com/ai-integration).
- **Webhooks:** not included. Email support@coingecko.com with subject `[Hackathon] Webhook access` if needed.

### 3.2 Endpoint map by product need

| Need | Endpoint | Access |
|---|---|---|
| Wallet holdings (Solana) | `/onchain/wallets/{address}/balances?networks=solana` | **Analyst+** |
| Wallet PnL / trades | `/onchain/wallets/{address}/pnl?networks=solana`, `/onchain/networks/solana/wallets/{address}/trades` | **Analyst+** |
| Token metadata + security | `/onchain/networks/solana/tokens/{address}/info` | paid plans |
| Top pools for a token | `/onchain/networks/solana/tokens/{address}/pools` | paid plans |
| Pool detail / reserves | `/onchain/networks/solana/pools/{address}` | paid plans |
| Pool OHLCV | `/onchain/networks/solana/pools/{address}/ohlcv/{timeframe}` | paid plans |
| Pool trades / recent activity | `/onchain/networks/solana/pools/{address}/trades`, `/trades/range` | paid / Analyst+ for range |
| Token trades across pools | `/onchain/networks/solana/tokens/{address}/trades` | **Analyst+** |
| Top holders / holder history | `/onchain/networks/solana/tokens/{address}/top_holders`, `/holders_chart` | **Analyst+** |
| Token OHLCV | `/onchain/networks/solana/tokens/{address}/ohlcv/{timeframe}` | **Analyst+** |
| Pool screener | `/onchain/pools/megafilter?networks=solana` | **Analyst+** |
| New / trending pools | `/onchain/networks/solana/new_pools`, `/trending_pools` | paid plans |
| Prices (CEX + DEX) | `/simple/price`, `/onchain/simple/networks/solana/token_price/{addresses}` | paid plans |
| Coin market data | `/coins/markets`, `/coins/{id}`, `/coins/{id}/market_chart` | paid plans |
| Categories / narratives | `/coins/categories`, `/coins/categories/list` | paid plans |
| RWA / tokenized stocks | `/rwas/list`, `/rwas/markets`, `/rwas/{id}`, `/rwas/{id}/tickers` | paid plans |
| Derivatives / funding | `/derivatives`, `/derivatives/underlyings` | paid / Analyst+ |
| Public treasuries | `/entities/list`, `/public_treasury/{entity_id}` | paid plans |
| News / AI insights | `/news`, `/insights` | **Analyst+** |
| Global data / fear & greed | `/global`, `/global/fear_and_greed_chart` | paid / Analyst+ |

**Verified in this environment (no key):**
- `GET https://api.coingecko.com/api/v3/ping` → `{"gecko_says":"(V3) To the Moon!"}`
- `GET /coins/markets?vs_currency=usd&ids=solana,bitcoin` → live prices (SOL $73.76 at the time of research).
- `GET /onchain/networks/solana/trending_pools` → live Solana pool data.
- **Key-gated:** `/onchain/networks/solana/tokens/{address}/info` → 401; `/onchain/networks/solana/pools/{address}` → 401; `/onchain/pools/megafilter` → 401. The Analyst key is what unlocks the product-grade data.
- **Free fallback for prototyping:** the GeckoTerminal public API (`https://api.geckoterminal.com/api/v2/networks/solana/...`) returns token info, pool detail, and pool lists. It is rate-limited (~30 calls/min) but enough to build and demo before the key arrives. Note: GeckoTerminal is CoinGecko-owned, but for the submission use the official CoinGecko endpoints with the Analyst key.

### 3.3 What this means for architecture

- **Do not build a wallet app around a public RPC.** Public Solana RPC endpoints were rate-limited/blocked in this environment (`429`, `chain not available on free plan`). The Analyst `/onchain/wallets/{address}/balances` endpoint is the reliable path and is a core CoinGecko use.
- **Cache aggressively.** One portfolio can require 1 wallet call + 1 token-info call + 1 pools call per holding. At 500 RPM, batch and cache; do not refetch on every keystroke.
- **Use the SDK or plain REST.** TypeScript SDK: `@coingecko/coingecko-typescript`. Python SDK: `coingecko-sdk`. The MCP server is useful for coding agents but not required at runtime.
- **Solana integration can be wallet-connect + onchain data + deep links.** You do not need to write a Rust program to qualify. A Phantom connection plus real onchain pool/token data is meaningful. If you want more, add a Blink or a Jupiter swap deep link.

---

## 4. What the Builder Kit already covers (do not reskin)

The [Builder Kit](https://faint-thicket-5vqq.here.now/) ships one working reference recipe per track. Judges have seen these.

| Track | Official recipe | What it demonstrates |
|---|---|---|
| AI Agents | **Market agent** | Browser-run agent over a Solana wallet; tool calls to CoinGecko; cited brief; live mode with Anthropic/OpenAI/OpenRouter/Gemini keys |
| Consumer Apps | **Wallet interface** | Connect Phantom, view a real wallet |
| Trading | **Screener with a decision log** | Screen → checks → score → decision → Telegram alert; Node runner every 15 minutes; `decisions.jsonl` |
| Analytics | **RWA analytics** | Tokenized stocks/ETFs/commodities: category share, issuers, Solana pools, holders, trades, closed-market price moves |

The rules explicitly say **"A template, starter or Builder Kit recipe with a new skin and little else"** is not considered for prizes. Use the recipes to learn the endpoints and auth patterns; do not ship one.

### 4.1 The 20 official prompts (avoid direct duplication)

**AI Agents:** token due-diligence agent; "why did it move?" agent; Squads treasury agent; new-pool scout; price-check plugin for agent trades.

**Consumer Apps:** pre-swap token check; pay-with-any-token Solana Pay checkout; weekly wallet digest; crypto tax tool; tokenized stocks/RWA app.

**Trading:** survivorship-bias-free DEX backtester; LP position planner; funding/basis monitor; execution-quality report; tokenized-asset premium tracker.

**Analytics:** launchpad survival study; narrative rotation tracker; live chart embeds; treasury company risk tracker; daily market recap generator.

**Read:** the prompts are deliberately broad. The winning move is a **specific user with a sharp pain**, not a broader version of an official prompt. If your idea is one of the 20, you need a materially different angle and execution.

---

## 5. Gap analysis: where the open space is

| Gap | Why it is open | Who cares | Fit |
|---|---|---|---|
| **Portfolio-level exit liquidity / realizable value** | Official prompts cover LP planning, execution reports, and wallet digests, but none answer "what is my whole bag worth if I sell it?" | Traders, DAOs, funds, airdrop farmers, token teams | **Trading** |
| LP position-level risk with rebalancing | Official idea exists, recipe does not go deep | LPs on Orca/Raydium/Meteora | Trading |
| Treasury policy + Squads execution | Official idea exists, no recipe; integration is hard | DAOs, startups | AI Agents |
| Empirical execution quality | Official idea exists, no recipe; wallet trades data is Analyst-gated | Active traders | Trading |
| Long-tail survival/index | Official idea exists; needs historical snapshots and methodology | Analysts, media | Analytics |
| Pay-with-any-token checkout | Official idea exists; payments/swap routing is heavy for 14 days | Merchants, emerging-market users | Consumer |

**The sharpest gap:** most tools show **paper value**. Few show **realizable value** at the portfolio level. That is a one-sentence product, a visceral demo, and a defensible data story.

---

## 6. Candidate concepts and scoring

Weights reflect the judges' stated criteria plus 14-day feasibility. Scores are 1–10; weighted score is out of 100.

| Weight | Criterion | Why |
|---:|---|---|
| 20 | Usefulness | "Would someone use it next week?" |
| 20 | CoinGecko data at work | Core requirement; data must drive the product |
| 20 | Execution feasibility | Solo + AI, 14 days, judge must run it from README |
| 15 | Solana integration | Meaningful onchain/wallet/payment use |
| 15 | Differentiation | Not an official prompt or recipe reskin |
| 10 | Demo wow / shareability | 3-minute story, screenshots, word of mouth |

| Concept | Useful | CG data | Feasible | Solana | Diff. | Demo | **Score** |
|---|---:|---:|---:|---:|---:|---:|---:|
| **A. Exit Liquidity X-Ray** (Trading) | 10 | 10 | 8 | 9 | 9 | 9 | **92.0** |
| B. LP Risk Lab (Trading) | 9 | 9 | 6 | 8 | 7 | 8 | 78.5 |
| C. Squads Treasury Copilot (AI Agents) | 9 | 8 | 5 | 10 | 8 | 7 | 78.0 |
| D. Launchpad Survival Index (Analytics) | 8 | 9 | 6 | 7 | 7 | 8 | 75.0 |
| E. Pay-with-any-token checkout (Consumer) | 9 | 7 | 5 | 9 | 7 | 7 | 73.0 |
| F. Grounded DD Agent (AI Agents) | 7 | 8 | 7 | 6 | 4 | 5 | 64.0 |

**Why A wins:** it is the only concept that scores 9+ on usefulness, CoinGecko centrality, differentiation, and demo simultaneously, while remaining buildable without an LLM or a smart contract.

**Why not F (the obvious agent):** it is official prompt #1, the market agent recipe already demonstrates it, and the AI Agents track is likely to be crowded with generic due-diligence agents. Our edge is not "another agent"; it is a rigorous, deterministic risk number.

---

## 7. Recommendation: Exit Liquidity X-Ray

### 7.1 One-liner

> **Connect a Solana wallet and see what your portfolio is actually worth if you tried to sell it today — not just the number your portfolio tracker shows.**

Working names: **Exit Liquidity**, **Liquidity Mirage**, **Realizable**. "Liquidity Mirage" is the most shareable; "Exit Liquidity" is the clearest.

### 7.2 User and pain

- **Primary user:** a Solana trader or fund with a concentrated portfolio of long-tail tokens.
- **Secondary users:** DAO/treasury managers, airdrop farmers, token teams, and anyone who has ever watched a portfolio value evaporate on the way out.
- **Pain:** portfolio trackers mark holdings at the last price. That price is only valid for small trades. A $500k position in a $3M pool cannot exit at the mark; the realized value can be 10–40% lower. Users discover this **while selling**, which is the worst time.
- **Job to be done:** "Before I need the money, tell me which of my bags are actually liquid, and how much I would lose getting out."

### 7.3 Why it fits the judges' criteria

| Criterion | How this product answers it |
|---|---|
| **Usefulness** | A real, recurring question for anyone with a long-tail Solana portfolio; the answer changes weekly. |
| **CoinGecko data at work** | Wallet balances, token prices, pool reserves, top holders, token security, trades — all core. The product is a CoinGecko data product, not a wrapper. |
| **Execution** | Deterministic pipeline; no LLM key required; judge can run it from the README with a demo wallet or a sample portfolio. |
| **Solana integration** | Phantom wallet connection; real SPL mints; Solana pool/token data; Explorer links; optional Jupiter swap deep link. |
| **Design and demo** | One screen: **Paper $1.24M → Realizable $612k (51% exit discount)**. Then a per-token drill-down with an exit curve and red flags. |
| **Track lens** | "Are the numbers right, and is the risk handled?" — the product is literally a numbers-and-risk product. |

### 7.4 Core output

For a connected wallet:

1. **Portfolio summary**
   - Paper value (mark-to-market)
   - Realizable value at 25% / 50% / 100% of position
   - Weighted exit discount
   - "Liquid now" share (positions that can exit within 2% impact)
2. **Per-token table**
   - Token, balance, paper value
   - Exit value at 100%, discount %
   - Deepest pool, TVL, 24h volume
   - Risk flags: mint authority live, freeze authority live, top-10 concentration, pool age, thin liquidity, honeypot unknown
3. **Token detail**
   - Exit curve: discount vs position size (log scale)
   - Pool breakdown: which pools absorb the sell, in what order
   - Security card: mint/freeze authority, top holders, GT score, holder count
   - "Modeled vs executable" comparison: CoinGecko depth estimate vs live Jupiter quote
4. **Share card**
   - PNG with headline numbers + "Data by CoinGecko API"
   - Example: "My $1.24M Solana portfolio is worth $612k if I sell today."
5. **Methodology page**
   - Formulas, assumptions, fee table, limitations, and why the number is a range, not a promise.

### 7.5 Data flow

```
Phantom / paste address
        │
        ▼
CoinGecko /onchain/wallets/{address}/balances?networks=solana
        │  holdings, balances, price_usd, value_usd, total_reserve_in_usd
        ▼
For each holding:
  /onchain/networks/solana/tokens/{mint}/info        → security, holders, GT score
  /onchain/networks/solana/tokens/{mint}/pools       → top pools, reserves, volume, DEX
  /onchain/networks/solana/tokens/{mint}/top_holders → concentration (Analyst+)
  /onchain/networks/solana/tokens/{mint}/trades/range→ empirical impact calibration (Analyst+)
        │
        ▼
Exit model (constant-product / range approximation, fees, fragmentation haircut)
        │
        ├──► Conservative / base / optimistic range
        │
        └──► Optional Jupiter /swap/v1/quote → executable anchor
        │
        ▼
Dashboard + share card + methodology
```

**Why both CoinGecko and Jupiter?** CoinGecko is the data backbone and the source of the risk context. Jupiter is a live executable quote used to **validate** the model, not to replace it. When the two disagree, the product shows the gap — that is a feature ("the model says $440k, the route says $385k; here is why").

### 7.6 The model (v1)

For a token with amount `A` and USD price `p`, position value `S = A × p`.

For each pool `i` where the token is tradable:

- `R_i` = pool reserve in USD (CoinGecko `reserve_in_usd`)
- `X_i` = token-side reserve ≈ `(R_i / 2) / p`
- `Y_i` = quote-side reserve ≈ `(R_i / 2) / quote_price`
- fee `f_i` from the DEX (0.25% Raydium, 0.30% Orca/Meteora, 0.25% PumpSwap, 1% Pump.fun; configurable)

For a sell of `dx` token units into a constant-product pool:

```
out_quote = Y_i × dx × (1 − f_i) / (X_i + dx)
out_usd   = out_quote × quote_price
```

Allocate the position across pools greedily by marginal USD output per token sold. Report:

- **Base estimate:** full pool set, standard fees.
- **Conservative estimate:** 50% depth haircut (accounts for CLMM/DLMM concentration, fragmentation, and MEV).
- **Executable anchor:** Jupiter quote for the same size, when available.

**Limitations to state openly:**

- CLMM/DLMM pools are not constant-product; the reserve is not uniformly distributed across the price range.
- Pool reserves can be stale or include locked/unsellable liquidity.
- Routing, fees, priority fees, and MEV are not fully captured.
- A quote is not a guarantee; it is a point-in-time executable route.
- The product is a risk estimate, **not financial advice**.

### 7.7 Live validation (1 Dec 2026, 19:32 UTC)

We ran a spike against live Solana data. Reference prices and pool reserves from GeckoTerminal/CoinGecko; executable quotes from Jupiter. "Conservative" applies a 50% depth haircut to account for CLMM/DLMM concentration and fragmentation.

| Token | Position | Model exit | Model cost | Conservative cost | Jupiter exit | Jupiter cost |
|---|---:|---:|---:|---:|---:|---:|
| TRUMP | $10,000 | $9,959 | 0.41% | 0.53% | **$9,995** | **0.05%** |
| TRUMP | $100,000 | $98,565 | 1.44% | 2.54% | **$99,269** | **0.73%** |
| TRUMP | $500,000 | $471,652 | 5.67% | 10.34% | **$355,723** | **28.86%** |
| USELESS | $100,000 | $97,048 | 2.95% | 5.46% | **$97,791** | **2.21%** |
| USELESS | $500,000 | $439,642 | 12.07% | 20.83% | **$387,526** | **22.49%** |
| geeg | $1,000 | $968 | 3.17% | 5.64% | **$912** | **8.79%** |
| geeg | $5,000 | $4,392 | 12.16% | 20.82% | **$3,656** | **26.87%** |
| geeg | $10,000 | $7,918 | 20.82% | 33.08% | **$5,730** | **42.70%** |

**What this proves:**

- The core insight is real and large: a **$10k position in a micro-cap realizes ~$5.7k (42.7% exit cost)**, while a $10k position in a deep token costs as little as **0.05%**. That contrast is a demo screenshot by itself.
- The model is close at moderate size (USELESS $100k: 2.95% vs 2.21%; TRUMP $100k: 1.44% vs 0.73%) — within ~0.7 percentage points.
- The model **underestimates badly at size**: TRUMP $500k is 5.67% modeled vs **28.86% executable**; USELESS $500k is 12.07% vs 22.49%. The conservative case brackets USELESS but not TRUMP. The live executable anchor is mandatory, not decorative.
- Even a "deep" token has a cliff. **TVL is not depth.** Fragmentation, CLMM/DLMM concentration, fees, and routing dominate at size.
- The product should show a **range** (model, conservative, executable) and explain the gap. That is more credible than a single "true value" number.

**Security context from the same data:**

- TRUMP: mint authority `no`, freeze authority `no`, top-10 holders **88.06%**, 693,698 holders, GT score 87.0.
- USELESS: mint authority `no`, freeze authority `no`, top-10 holders **39.17%**, 70,840 holders, GT score 71.5.
- geeg: $37k indexed TVL, 1,379 holders, top-10 **34.42%**, pools created less than 24 hours before the spike — a classic "looks liquid until you sell" case.

> Full method, routes, and limitations: [`research/exit-liquidity-spike.md`](./exit-liquidity-spike.md). Raw output: [`spike/results.json`](../spike/results.json).

### 7.8 MVP scope (must ship)

- [ ] Landing page with a clear value proposition and a **sample wallet** demo (no connection needed).
- [ ] Phantom connect + paste-address fallback.
- [ ] CoinGecko wallet balances → portfolio table.
- [ ] Exit model for each holding + portfolio summary.
- [ ] Token detail with exit curve and risk flags.
- [ ] Share card (PNG) + attribution.
- [ ] Methodology page.
- [ ] README with setup, `.env.example`, "How CoinGecko API is used", "How Solana is used", screenshots.
- [ ] 3-minute demo video.

### 7.9 Stretch (only after MVP is solid)

- Public "exit risk leaderboard" for well-known Solana wallets/DAOs.
- Alerts when a holding's exit discount crosses a threshold (Telegram/email).
- Compare DEX exit vs CEX liquidity using CoinGecko exchange/ticker data.
- Multi-chain EVM support via the same wallet-balances endpoint.
- A Blink/Action: "Check any token's exit liquidity" in an X post.
- An API for funds/DAOs.
- An optional AI summary ("why is this token illiquid?") grounded in CoinGecko news/insights — only if it does not compromise determinism.

### 7.10 What not to build

- A generic portfolio tracker with PnL charts. That is a crowded category and not the insight.
- An LLM agent that hallucinates numbers. The product's credibility is deterministic data.
- A full trading bot or custody product. Too much risk, too little time.
- A mobile app. Web + wallet connect is enough for the demo and the judges.

### 7.11 Demo script (3 minutes)

| Time | Beat | Visual |
|---|---|---|
| 0:00–0:20 | "Your portfolio tracker says $1.24M. That number is a lie for any position bigger than the pool." | Headline card with paper vs realizable |
| 0:20–0:50 | Connect a real Solana wallet. Show the summary: paper, realizable, exit discount, liquid-now share. | Wallet connect → summary |
| 0:50–1:40 | Drill into the worst token. Show the exit curve and the 43% haircut; show mint/freeze authority and top-10 concentration. | Token detail |
| 1:40–2:20 | Compare with a deep token (TRUMP) where $100k costs ~1%. Explain why depth, not market cap, is the number that matters. | Side-by-side |
| 2:20–2:50 | Open the methodology page; show the live Jupiter quote vs the model; explain the conservative range. | Methodology + quote |
| 2:50–3:00 | Share card, repo, attribution. | Share card |

---

## 8. Backup concepts (if the user prefers a different track)

### B. LP Risk Lab — Trading
Backtest a concentrated-liquidity position on Orca/Raydium/Meteora: fees earned vs impermanent loss, time in range, rebalancing policy, and a pool comparison. Data: pool OHLCV, trades, token prices, megafilter. **Why not first:** official prompt #2; concentrated-liquidity math is a 14-day risk; harder to validate than exit liquidity.

### C. Squads Treasury Copilot — AI Agents
Watch a Squads multisig, enforce a policy (stablecoin runway, single-token exposure), and draft a rebalance proposal. Data: wallet balances, prices, pool liquidity. **Why not first:** Squads integration + policy engine + agent reliability in 14 days; the AI Agents track is likely to be crowded.

### D. Launchpad Survival Index — Analytics
Follow every Solana launchpad token and show how many still have real liquidity after 7/30 days, by launchpad, as a live dashboard. Data: megafilter by pool creation, pool OHLCV, categories. **Why not first:** official prompt #1; requires historical snapshots and a defensible "real liquidity" definition.

### E. Pay-with-any-token checkout — Consumer
Solana Pay checkout priced in local currency, paid in any token, settled in USDC. Data: onchain prices, fiat rates, pool liquidity. **Why not first:** payments + swap routing + merchant UX is a lot for 14 days; strong long-term product.

### F. Grounded Due-Diligence Agent — AI Agents
A token research agent with citations for every number. **Why not first:** official prompt #1 and already demonstrated by the market-agent recipe; generic agent submissions will be plentiful.

---

## 9. Day-by-day execution plan (1–15 Dec)

Assumes a solo builder with AI assistance, ~6–8 focused hours/day, and the Analyst key arriving within 1–3 days of the claim.

| Day | Date | Deliverable | Verification |
|---:|---|---|---|
| 1 | 1 Dec | Earn profile, claim Analyst key, create public repo, scaffold app, sample portfolio JSON | Key request submitted; `npm run dev` works |
| 2 | 2 Dec | CoinGecko client + wallet balances + token info + pools; caching layer | Live call returns a real wallet's holdings |
| 3 | 3 Dec | Exit model v1 + unit tests; Jupiter quote adapter | Model vs Jupiter table for 3 tokens |
| 4 | 4 Dec | Portfolio summary + holdings table UI | Screenshot with real data |
| 5 | 5 Dec | Token detail: exit curve, pool breakdown, risk flags | Screenshot of the worst token |
| 6 | 6 Dec | Share card + attribution + empty/error states | Downloadable PNG |
| 7 | 7 Dec | End-to-end with 3 real wallets (whale, mid, retail); fix data gaps | No crashes; numbers reconcile |
| 8 | 8 Dec | Methodology page + README + `.env.example` | A judge can run it from README |
| 9 | 9 Dec | Demo video script + recording; build-in-public posts | Video <3 min, public link |
| 10 | 10 Dec | **Submit early** on Earn; gather feedback | Submission confirmation |
| 11 | 11 Dec | Stretch: leaderboard or alerts | Working feature |
| 12 | 12 Dec | **Hard deadline for Analyst key claim**; polish | Key claimed; screenshots updated |
| 13 | 13 Dec | Performance, rate-limit handling, edge cases | Load test with 20 holdings |
| 14 | 14 Dec | Final QA, update submission, buffer | All checklist items green |
| 15 | 15 Dec | **Submit/confirm before 23:59 UTC** | Confirmation screenshot |

**Critical path:** Analyst key → wallet balances → exit model → UI → demo. Do not start with the share card or stretch features.

**If the key is delayed:** build against GeckoTerminal public data + a sample portfolio; swap the base URL/header behind an adapter. Do not block.

---

## 10. Submission checklist

### Product
- [ ] Works end to end with a real Solana wallet.
- [ ] CoinGecko API is core (wallet balances + token/pool data).
- [ ] Solana is meaningful (wallet connect + onchain data).
- [ ] "Data by CoinGecko API" visible wherever data appears.
- [ ] No keys in the repo; `.env.example` only.
- [ ] README: setup, "How CoinGecko API is used", "How Solana is used", 2–4 screenshots/GIFs.
- [ ] Demo video ≤3 min, public.
- [ ] Public GitHub repo.
- [ ] One track only (Trading & Financial Markets).

### Submission form (Earn)
- [ ] Project name + one-line pitch.
- [ ] Public GitHub repo link.
- [ ] Demo video link.
- [ ] "What role does CoinGecko API play in your project?"
- [ ] "How does your project use Solana?"
- [ ] Team members' X handles.
- [ ] Optional feedback on building with CoinGecko API.

### Manual steps only the user can do
- [ ] Create/complete a Superteam Earn profile.
- [ ] Claim the Analyst key by **12 Dec 23:59 UTC** via [tally.so/r/4arjxO](https://tally.so/r/4arjxO).
- [ ] Confirm eligibility (not in an excluded country; KYC if requested).
- [ ] Create the public GitHub repo / authorize push.
- [ ] Record/upload the demo video.
- [ ] Post on X and tag [@coingecko_api](https://x.com/coingecko_api) and [@superteam](https://x.com/superteam).
- [ ] Press submit on Earn before **15 Dec 23:59 UTC**.

---

## 11. What this unlocks beyond the prize

The hackathon is a forcing function, not the only outcome:

- **A free year of data access is on the table.** Even a 4th/5th place wins a 1-year Analyst plan ($1,548); 1st–3rd also win a 1-year Lite plan ($5,988). The complimentary Analyst key alone (500k calls, 500 RPM until 31 Dec) is enough to validate a paid product.
- **A shippable portfolio piece.** "I built a live Solana exit-liquidity analyzer that shows a 43% haircut on a micro-cap" is a stronger credential than another dashboard.
- **A product after the demo.** The same pipeline can power a paid risk API for funds/DAOs, a weekly liquidity newsletter, or a wallet integration. The hackathon gives a deadline and judges; the code is reusable.
- **Distribution.** Build-in-public posts tagging @coingecko_api and @superteam put the work in front of the sponsor and the Solana community, regardless of the leaderboard.
- **A reusable data moat.** Pool-depth snapshots, token-security history, and exit-curve calibration improve with time; the hackathon is day one of that dataset.

If the goal is only "learn what this is", the answer is: a legitimate 2-week Solana data hackathon with unusually good API access and a real cash prize. If the goal is "what should we do", the answer is the Exit Liquidity X-Ray.

---

## 12. Open questions (do not block the build)

1. **Location/eligibility:** the excluded-countries list matters. If the user is in a restricted region, the prize may not be payable.
2. **Solo or team:** solo is feasible for the MVP; a designer + a videographer would improve the demo.
3. **Track preference:** the recommendation is Trading; if the user wants AI Agents, the backup is the Squads Treasury Copilot.
4. **GitHub/X availability:** needed for submission; can be created during the build.
5. **Time budget:** the plan assumes ~6–8 focused hours/day. If less, cut the stretch list, not the MVP.
6. **Existing project:** if the user has one, the rules require a new, separate feature built from 1 Dec, documented in the README.

---

## 13. Sources

| Source | Used for |
|---|---|
| [superteam.fun/earn/hackathon/long-tail](https://superteam.fun/earn/hackathon/long-tail) | Dates, prize headline, tracks, FAQ |
| [superteam.fun/api/hackathon/long-tail](https://superteam.fun/api/hackathon/long-tail) | Four track slugs and titles |
| [Listing: AI Agents](https://superteam.fun/api/listings/details/long-tail-ai-agents-with-coingecko-data) | Full brief, ideas, judging, prizes, rules |
| [Listing: Consumer Apps](https://superteam.fun/api/listings/details/long-tail-consumer-apps-with-coingecko-data) | Full brief, ideas, judging, prizes, rules |
| [Listing: Trading](https://superteam.fun/api/listings/details/long-tail-trading-and-financial-markets-with-coingecko-data) | Full brief, ideas, judging, prizes, rules |
| [Listing: Analytics](https://superteam.fun/api/listings/details/long-tail-analytics-data-and-media-with-coingecko-data) | Full brief, ideas, judging, prizes, rules |
| [Long Tail Builder Kit](https://faint-thicket-5vqq.here.now/) | Recipes, setup, API base URL, rules |
| [Builder Kit: Start here](https://faint-thicket-5vqq.here.now/start/index.html) | First call, auth, Solana network ID, submission checklist |
| [CoinGecko endpoint overview](https://docs.coingecko.com/reference/endpoint-overview) | Endpoint map, plan gating |
| [Wallet balances docs](https://docs.coingecko.com/reference/wallet-token-balances) | Wallet data shape, Analyst requirement |
| [Wallet PnL docs](https://docs.coingecko.com/reference/wallet-pnl) | PnL data shape |
| [Excluded countries](https://support.coingecko.com/hc/en-us/articles/51759637961881-Excluded-Countries-List) | Eligibility |
| [Attribution guide](https://brand.coingecko.com/resources/attribution-guide) | Attribution requirement |
| [CoinGecko API docs](https://docs.coingecko.com/) | General reference |
| [Solana agent guide](https://solana.com/developers/docs/intro/coding-with-agents) | Solana tooling for agents |

**Live data captured during research (1 Dec 2026):** CoinGecko `/ping`, `/coins/markets`, `/onchain/networks/solana/trending_pools`; GeckoTerminal token/pool endpoints; Jupiter `/swap/v1/quote` for TRUMP, USELESS, and geeg. See `research/exit-liquidity-spike.md` and `spike/results.json`.

---

## Appendix A — Track JSON

See [`research/tracks.json`](./tracks.json) for the machine-readable track data (titles, slugs, rewards, deadlines, official ideas, judge lens, recipe).

## Appendix B — Live spike

See [`research/exit-liquidity-spike.md`](./exit-liquidity-spike.md) and [`spike/exit-liquidity.mjs`](../spike/exit-liquidity.mjs). Run:

```bash
node spike/exit-liquidity.mjs --demo
```

The script uses no external dependencies, reads live public data, and prints a table plus JSON.

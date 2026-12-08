# Exit Liquidity — feasibility spike

**Date:** 1 December 2026
**Question:** Can we measure what a Solana position is *actually* worth if sold, using CoinGecko data, and is the insight strong enough for the Long Tail hackathon?

**Answer:** Yes. The spike runs end-to-end on live data. A $10,000 position in a micro-cap realized **$5,730 (42.7% exit cost)**, while a $100,000 position in a deep token realized **$99,269 (0.73% exit cost)**. The gap between "pool TVL" and "executable exit" is the product.

---

## 1. Method

For each token:

1. Fetch token metadata and top pools from CoinGecko's public onchain API (via the GeckoTerminal public API, same data family).
2. Build a constant-product approximation of each pool:
   - `X = (reserve_usd / 2) / token_price` (token-side depth)
   - `Y = (reserve_usd / 2) / quote_price` (quote-side depth)
   - DEX fee: 0.25% Raydium/PumpSwap, 0.30% Orca/Meteora, 1% Pump.fun, configurable.
3. Allocate the position across pools greedily by marginal USD output per token sold.
4. Repeat with a **50% depth haircut** as a conservative case (CLMM/DLMM liquidity is not uniformly distributed).
5. Fetch a **live Jupiter quote** for the same position size as an executable cross-check.

The script is at [`spike/exit-liquidity.mjs`](../spike/exit-liquidity.mjs); raw output at [`spike/results.json`](../spike/results.json).

Reproduce:

```bash
node spike/exit-liquidity.mjs --demo --save
# or a custom token:
node spike/exit-liquidity.mjs <mint> 10000 100000
```

---

## 2. Results (live, 1 Dec 2026, 19:32 UTC)

### TRUMP — deep token, $8.78M indexed TVL, 693,698 holders, top-10 88.06%

| Position | Model | Model cost | Conservative | Cons. cost | Jupiter executable | Exec. cost |
|---:|---:|---:|---:|---:|---:|---:|
| $10,000 | $9,959 | 0.41% | $9,947 | 0.53% | **$9,995** | **0.05%** |
| $100,000 | $98,565 | 1.44% | $97,459 | 2.54% | **$99,269** | **0.73%** |
| $500,000 | $471,652 | 5.67% | $448,284 | 10.34% | **$355,723** | **28.86%** |

Jupiter routes: `Scorch > Meteora DLMM`, `Scorch > Meteora DLMM > GoonFi V2`, `GoonFi V2 > Meteora DLMM > Raydium CLMM`.

**Read:** even a "deep" token has a cliff. At $500k, the pool-TVL model says a 5.7% haircut; the live route says **28.9%**. The paper depth is not the executable depth.

### USELESS — mid-cap, $3.67M indexed TVL, 70,840 holders, top-10 39.17%

| Position | Model | Model cost | Conservative | Cons. cost | Jupiter executable | Exec. cost |
|---:|---:|---:|---:|---:|---:|---:|
| $100,000 | $97,048 | 2.95% | $94,540 | 5.46% | **$97,791** | **2.21%** |
| $500,000 | $439,642 | 12.07% | $395,862 | 20.83% | **$387,526** | **22.49%** |

Jupiter routes: `Whirlpool > Raydium CP > BisonFi > Scorch`, `Meteora DLMM > Raydium CP > GoonFi V2 > BisonFi > Whirlpool`.

**Read:** the conservative case brackets the executable quote at $500k (20.8% vs 22.5%). This is the range the product should show.

### geeg — micro-cap, $37k indexed TVL, 1,379 holders, top-10 34.42%, pools created <24h before

| Position | Model | Model cost | Conservative | Cons. cost | Jupiter executable | Exec. cost |
|---:|---:|---:|---:|---:|---:|---:|
| $1,000 | $968 | 3.17% | $944 | 5.64% | **$912** | **8.79%** |
| $5,000 | $4,392 | 12.16% | $3,959 | 20.82% | **$3,656** | **26.87%** |
| $10,000 | $7,918 | 20.82% | $6,692 | 33.08% | **$5,730** | **42.70%** |

Jupiter routes: `Pump.fun Amm > BisonFi`, `Pump.fun Amm > Meteora DLMM > BisonFi`, `Meteora DLMM > Pump.fun Amm > Scorch > BisonFi`.

**Read:** the headline demo. A **$10k bag is worth $5.7k on exit**. The model understates the cost by ~22 percentage points; the conservative case still understates by ~9.6. For thin tokens, the executable quote is the anchor, not the model.

---

## 3. What the spike proves

1. **The insight is real and large.** Exit costs range from **0.05%** on a $10k deep-token position to **42.7%** on a $10k micro-cap position. That is a 850× spread, and it is invisible in a normal portfolio tracker.
2. **Pool TVL is a misleading depth metric.** TRUMP has $8.78M indexed TVL but a $500k exit costs 28.9% on the live route. Fragmentation, CLMM/DLMM concentration, fees, and routing dominate at size.
3. **The model needs an executable anchor.** The constant-product model is close at moderate size (USELESS $100k: 2.95% vs 2.21%; TRUMP $100k: 1.44% vs 0.73%) but diverges at size (TRUMP $500k: 5.67% vs 28.86%). A product that only shows the model would be wrong in the most important cases.
4. **A range is the honest UX.** Show model (base), conservative (50% haircut), and executable (Jupiter quote). Label each. Explain why they differ. That is more credible than a single "true value" number.
5. **Security context is cheap to add and valuable.** Mint/freeze authority, top-10 concentration, holder count, pool age, and GT score come from the same token-info call. They turn a number into a risk story.

---

## 4. Product implications

- **Hero metric:** "Paper value vs realizable value" at the portfolio level.
- **Hero visual:** the exit curve for the worst token — discount vs position size, with the live quote as a dot on the curve.
- **Hero share card:** "My $1.2M Solana portfolio is worth $X if I sell today."
- **Trust layer:** a methodology page with the formula, the fee table, the depth haircut, and the live quote comparison.
- **Risk layer:** mint/freeze authority, top-10 concentration, pool age, thin liquidity, and a "price impact > 10%" warning.
- **Demo story:** start with a deep token (looks fine), then a mid-cap (cliff at $500k), then a micro-cap (43% haircut at $10k). The contrast is the 3-minute video.

---

## 5. Limitations (state these in the submission)

- CLMM/DLMM pools are not constant-product; `reserve_usd` is not uniformly sellable at the current tick.
- Pool reserves can include locked or stale liquidity; some pools have inconsistent prices across DEXes.
- Jupiter quotes are point-in-time and route-dependent; a quote is not a guarantee.
- Fees, priority fees, MEV, and token transfer fees are not fully modeled.
- The model is a **risk estimate**, not financial advice.
- The public GeckoTerminal API is rate-limited; the production build should use the CoinGecko Analyst key (500k calls, 500 RPM) and cache.

---

## 6. Reproduction notes

- The script uses only Node 22 built-ins (`fetch`, `fs`), no dependencies.
- GeckoTerminal public API rate limit: ~30 calls/min. The script sleeps 2.5s between token calls and retries 429s with backoff.
- Jupiter quote API: `https://lite-api.jup.ag/swap/v1/quote` (no key). For production, check Jupiter's current terms/limits; CoinGecko remains the core data source.
- Token decimals: the script uses the GeckoTerminal token-info `decimals`; fallback is 6.
- Amounts are in USD; the Jupiter amount is `usd / price * 10^decimals`.

---

## 7. Files

| File | Purpose |
|---|---|
| [`spike/exit-liquidity.mjs`](../spike/exit-liquidity.mjs) | Runnable spike: model + live Jupiter cross-check |
| [`spike/results.json`](../spike/results.json) | Raw output captured 1 Dec 2026 19:32 UTC |
| [`research/long-tail-hackathon.md`](./long-tail-hackathon.md) | Full hackathon dossier and recommendation |
| [`research/tracks.json`](./tracks.json) | Machine-readable track data |

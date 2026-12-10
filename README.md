# Long Tail 2026 — research & build workspace

Research on the **Long Tail: A Solana Hackathon** by CoinGecko API × Superteam, and a validated product direction for it.

> **TL;DR:** It is a real 14-day hackathon (1–15 Dec 2026) with **$31,250 USDC + $90,432 in API plans + 8 Seeker phones**, 25 winners (5 per track across 5 tracks). The best fit for us is **Exit Liquidity X-Ray** in the **Trading & Financial Markets** track: connect a Solana wallet and show what the portfolio is *actually* worth if sold, not just its mark-to-market value. Live spike: a $10k micro-cap position realized **$5,730 (42.7% exit cost)**; a $10k deep-token position cost **0.05%**. **The MVP is now built in [`app/`](app/README.md).**

## Read in this order

| File | What it answers |
|---|---|
| [`research/long-tail-hackathon.md`](research/long-tail-hackathon.md) | Full dossier: dates, prizes, rules, track analysis, API map, gap analysis, scoring, recommendation, 14-day plan, submission checklist |
| [`research/tracks.json`](research/tracks.json) | Machine-readable track data (slugs, rewards, deadlines, official ideas, judge lens, recipes) |
| [`research/exit-liquidity-spike.md`](research/exit-liquidity-spike.md) | Feasibility spike: method, live results, interpretation, limitations |
| [`spike/exit-liquidity.mjs`](spike/exit-liquidity.mjs) | Runnable Node script: model + live Jupiter cross-check |
| [`spike/results.json`](spike/results.json) | Raw output captured 1 Dec 2026 19:32 UTC |

## The opportunity at a glance

| Item | Detail |
|---|---|
| Build window | 1–15 Dec 2026 |
| Deadline | 15 Dec 2026, 23:59:59 UTC |
| Results | 22 Dec 2026 |
| Cash | $31,250 USDC (top 3 per track only) |
| API plans | $90,432 (1-year Lite for 1st–3rd; Analyst for 4th–5th) |
| Devices | 8 Seeker phones (Seeker Mobile track, top 5 teams) |
| Winners | 25 (5 per track) |
| Tracks | Trading, AI Agents, Consumer, Analytics, Seeker Mobile |
| Free access | Analyst plan (500k calls, 500 RPM) until 31 Dec; **claim by 12 Dec** |
| Submission | Public GitHub repo + ≤3-min demo video + Earn form; **HUMAN_ONLY** |

### Prize math per track

| Place | USDC | Plan | Total value |
|---|---:|---|---:|
| 1st | $3,000 | 1-year Lite ($5,988) | $8,988 |
| 2nd | $2,000 | 1-year Lite ($5,988) | $7,988 |
| 3rd | $1,250 | 1-year Lite ($5,988) | $7,238 |
| 4th | $0 | 1-year Analyst ($1,548) | $1,548 |
| 5th | $0 | 1-year Analyst ($1,548) | $1,548 |

## Recommendation

**Build Exit Liquidity X-Ray for the Trading track.**

- **One-liner:** "Connect a Solana wallet and see what your portfolio is actually worth if you tried to sell it today."
- **Why it wins:** it is not one of the 20 official prompts; CoinGecko wallet/token/pool data is the core; it is deterministic and judge-runnable; Solana wallet connect + onchain data; the demo has a visceral "paper vs real" number; the track lens is literally "are the numbers right, and is the risk handled?"
- **Core data:** CoinGecko `/onchain/wallets/{address}/balances?networks=solana` (Analyst), token info (mint/freeze authority, top holders), token pools (reserves, volume, DEX), trades for calibration.
- **Trust layer:** show a range — model, conservative (50% depth haircut), and live Jupiter executable quote. Explain the gap.

### Live spike headline

| Token | Position | Model cost | Conservative | Jupiter executable |
|---|---:|---:|---:|---:|
| TRUMP | $500,000 | 5.67% | 10.34% | **28.86%** |
| USELESS | $500,000 | 12.07% | 20.83% | **22.49%** |
| geeg | $10,000 | 20.82% | 33.08% | **42.70%** |
| TRUMP | $10,000 | 0.41% | 0.53% | **0.05%** |

The gap between pool TVL and executable depth is the product.

## Build status (8 Dec 2026)

The MVP described above is implemented in [`app/`](app/README.md): a zero-dependency Node server plus a browser UI with sample-portfolio, wallet and single-token modes, exit-curve drill-down, risk flags, share card and methodology. `npm test` passes 16/16 and all three API modes were verified against live data. With no API key it runs on GeckoTerminal + Solana RPC + Jupiter; setting `COINGECKO_API_KEY` switches balances and market data to the Analyst plan. The Analyst key has since been configured locally and verified: a real 12-position wallet worth $296.3M analyzed with zero fallback notices (5.14% modeled exit cost). **Live app:** https://exit-liquidity-xray.vercel.app · **Repo:** https://github.com/bolajiev/exit-liquidity-xray · **Demo video:** [`app/docs/demo-v3.mp4`](app/docs/demo-v3.mp4).

Note: the official brief changed after the 1 Dec research — it now lists **five tracks** (Seeker Mobile was added), **$31,250 USDC**, **$90,432 in API plans** and 8 Seeker phones. The product recommendation is unchanged in track, but the 8 Dec [competitive scan](research/competitive-landscape.md) found the exit-liquidity one-liner is now crowded; the app therefore leads with a **target-raise exit plan** (which bags to sell, in what order), proper CoinGecko/GeckoTerminal attribution, and a working Analyst-key integration.

The user should do the two time-sensitive steps first:

1. Create/complete the Superteam Earn profile.
2. Claim the Analyst key at <https://tally.so/r/4arjxO> (deadline **12 Dec, 23:59 UTC**).

## Why it is worth doing even if we do not win

- **Free data access:** the Analyst key (500k calls, 500 RPM until 31 Dec) is enough to validate a paid product; 4th/5th place extends it a year.
- **A portfolio piece:** a live exit-liquidity analyzer with real numbers is a stronger credential than another dashboard.
- **A reusable product:** the same pipeline can become a risk API for funds/DAOs, a liquidity newsletter, or a wallet integration.
- **Distribution:** build-in-public posts tagging @coingecko_api and @superteam reach the sponsor and the Solana community.
- **A data moat:** pool-depth snapshots and exit-curve calibration improve over time; the hackathon is day one.

## Run the spike

```bash
node spike/exit-liquidity.mjs --demo --save
# custom token:
node spike/exit-liquidity.mjs <mint> 10000 100000
```

No dependencies. Node 22+. Uses the public GeckoTerminal API and Jupiter quote API; the production build should use the CoinGecko Analyst key.

## What only the user can do

These are the hard blockers; an agent can research and build, but cannot complete them:

1. **Create/complete a Superteam Earn profile** (the key form asks for it).
2. **Claim the Analyst key by 12 Dec 23:59 UTC:** <https://tally.so/r/4arjxO>.
3. **Confirm eligibility** against CoinGecko's excluded-countries list.
4. **Create the public GitHub repo** (or authorize a push).
5. **Record/upload the 3-minute demo video.**
6. **Post on X** and tag @coingecko_api and @superteam.
7. **Submit on Earn before 15 Dec 23:59 UTC** (listing is `HUMAN_ONLY`).

## Sources

- Hackathon: <https://superteam.fun/earn/hackathon/long-tail>
- Track API: <https://superteam.fun/api/hackathon/long-tail>
- Builder Kit: <https://faint-thicket-5vqq.here.now/>
- CoinGecko endpoints: <https://docs.coingecko.com/reference/endpoint-overview>
- Wallet balances: <https://docs.coingecko.com/reference/wallet-token-balances>
- Excluded countries: <https://support.coingecko.com/hc/en-us/articles/51759637961881-Excluded-Countries-List>
- Attribution: <https://brand.coingecko.com/resources/attribution-guide>

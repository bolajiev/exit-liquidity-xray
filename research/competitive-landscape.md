# Long Tail 2026 — competitive landscape & positioning check (8 Dec 2026)

## Why this was needed

The 1 Dec dossier picked **exit liquidity** as an open gap based on the official prompts and Builder Kit recipes. A GitHub/web scan on 8 Dec shows that gap has closed: many teams independently arrived at the same one-liner, and several already have live demos and videos. This memo records the evidence and the resulting change in strategy.

## Method

- GitHub repository search (`long-tail coingecko solana`, `exit liquidity coingecko`, `realizable solana coingecko`, plus each official prompt), sorted by recently updated, 8 Dec 2026.
- Direct README reads of the closest projects.
- Official listing APIs for all five tracks (rules, judging lens, submission package).
- Builder Kit trading recipe and CoinGecko attribution/ToS guidance.

## Closest competitors

| Project | Track | Pitch / core | Already has |
|---|---|---|---|
| [JesseJohn7/exitvalue](https://github.com/JesseJohn7/exitvalue) | Trading | "What your Solana wallet is really worth if you sold it today" — paper vs exit value, haircut, days to exit, A–F grade | Live Vercel app, 3-min Loom video, screenshots |
| [Inclover05/coingecko-long-tail](https://github.com/Inclover05/coingecko-long-tail) (ExitDepth) | Trading | Reference valuation vs bounded Jupiter quote ladder, market evidence, pool stress lab | Live Vercel app, screenshots, detailed method |
| [BGBug22/exitguard](https://github.com/BGBug22/exitguard) | AI Agents | Paper vs realizable, Illiquidity Trap Score, whale-shock stress, split-exit plan, evidence citations | Live GitHub Pages demo, 2:44 narrated video |
| [vincenbaj/Sellable](https://github.com/vincenbaj/Sellable) | AI Agents | "Your wallet shows what your tokens are worth. Sellable shows what you could actually sell them for" — max size within 5% slippage, cited briefs, watch/alerts, before-buy round trip | Live demo, web UI, 67 tests |
| [qmg1314/exit-door-liquidity-lab](https://github.com/qmg1314/exit-door-liquidity-lab) | Analytics | Liquidity durability, pool-age cohorts, modelled exit scenarios | Live Netlify demo in Analyst mode |
| [Ailenxfgo/exitscope](https://github.com/Ailenxfgo/exitscope), [dedih09/exit-door](https://github.com/dedih09/exit-door), [John-Ajay/exitability-solana](https://github.com/John-Ajay/exitability-solana), [michal490/exitlens](https://github.com/michal490/exitlens), [Sage-senpai/L.T.S.E](https://github.com/Sage-senpai/L.T.S.E), [ethochain-rgb/tailsweep](https://github.com/ethochain-rgb/tailsweep) | mixed | Same wallet/exit/health framing | mostly early-stage |
| [shenfu1991/slipaudit-solana](https://github.com/shenfu1991/slipaudit-solana), [drakilla/slippage-receipt](https://github.com/drakilla/slippage-receipt), [wklearn/solana-funding-basis-monitor](https://github.com/wklearn/solana-funding-basis-monitor), [spasysol/longtail-backtester](https://github.com/spasysol/longtail-backtester), [Sucimaru/long-tail-radar](https://github.com/Sucimaru/long-tail-radar) | Trading/Analytics | Each of the five official prompts already has multiple entries | mixed |

**Conclusion:** "portfolio exit value" alone is no longer a differentiator. It is now table stakes in at least three tracks. Our 1 Dec assumption was reasonable then and is wrong now.

## What is still genuinely open

1. **Capital-raising decision layer.** Everyone answers "what is it worth if I sell?" Nobody answers "**I need $X — which bags do I sell, in what order, and what do I actually receive?**" This is a Trading workflow (find, size, execute, manage), is deterministic, and is a natural extension of our exit curves.
2. **Published model disagreement.** Most entries show one number (or a grade). Our three-way model / conservative / executable range, with an explicit stale-price rejection rule, is defensible under the Trading lens ("are the numbers right, and is the risk handled?") — but only if we make the *decision* output, not just the chart.
3. **Attribution compliance.** CoinGecko ToS requires "Powered by CoinGecko" prominently at ≥10px and linked; on-chain data needs GeckoTerminal credit. Several competitors do this explicitly; ours currently only says "Data by CoinGecko API" in small text. This is a cheap, required fix.

## Actions taken after this research

- [x] Attribute correctly in UI, share card and docs ("Powered by CoinGecko" + linked GeckoTerminal credit in fallback mode).
- [x] Add a **target-raise exit plan** so the product answers a decision, not just a valuation.
- [x] Update positioning: lead with "liquidity risk / exit planning", not "another exit checker".
- [ ] Live demo URL — requires user deployment credentials (blocker).
- [ ] Demo video — user records; script in `app/README.md`.
- [ ] Public GitHub repo + Earn submission — user-owned.

## Honest odds

With a working app, Analyst key, tests and screenshots we are a credible entry, but several rivals already have live apps and videos and one has almost the identical pitch. Winning is plausible, not likely, unless we submit early with a clean demo and the decision-layer feature above. Even 4th/5th wins a year of Analyst access, so finishing is still worthwhile.

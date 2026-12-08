#!/usr/bin/env node
/**
 * Exit Liquidity spike
 * --------------------
 * Answers: "If I tried to sell this position today, what would I actually get?"
 *
 * Data:
 *   - CoinGecko/GeckoTerminal public API for Solana token metadata + pool reserves
 *   - Jupiter quote API as an executable cross-check
 *
 * This is a research spike, not financial advice. The model is a conservative
 * constant-product approximation; CLMM/DLMM pools are not constant-product, so
 * the script reports both a model estimate and a live executable quote.
 *
 * Usage:
 *   node spike/exit-liquidity.mjs --demo
 *   node spike/exit-liquidity.mjs <mint> 10000 100000
 *   node spike/exit-liquidity.mjs --demo --save
 */

import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const GT = "https://api.geckoterminal.com/api/v2";
const JUP = "https://lite-api.jup.ag/swap/v1/quote";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const FEE_BY_DEX = {
  raydium: 0.0025,
  "raydium-clmm": 0.0025,
  orca: 0.003,
  meteora: 0.003,
  pumpswap: 0.0025,
  "pump-fun": 0.01,
  phoenix: 0.0005,
  bisonfi: 0.0025,
};

const DEMO = [
  {
    sym: "TRUMP",
    mint: "6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN",
    sizes: [10_000, 100_000, 500_000],
  },
  {
    sym: "USELESS",
    mint: "Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk",
    sizes: [100_000, 500_000],
  },
  {
    sym: "geeg",
    mint: "FFGYqqDdULAQfjg1uUm1usfE8fJSLyKnVBpqZsPGpump",
    sizes: [1_000, 5_000, 10_000],
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url, { retries = 3, baseDelay = 8_000 } = {}) {
  let last;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: { accept: "application/json" } });
      const text = await res.text();
      let body;
      try {
        body = JSON.parse(text);
      } catch {
        body = { raw: text };
      }
      if (res.status === 429) {
        last = new Error(`429 rate limited: ${url}`);
        await sleep(baseDelay * (attempt + 1));
        continue;
      }
      if (!res.ok) {
        last = new Error(`${res.status} ${url}: ${text.slice(0, 200)}`);
        if (res.status >= 500) {
          await sleep(baseDelay * (attempt + 1));
          continue;
        }
        throw last;
      }
      return body;
    } catch (err) {
      last = err;
      if (attempt < retries) await sleep(baseDelay * (attempt + 1));
    }
  }
  throw last;
}

function buildPools(json, mint) {
  return (json.data ?? [])
    .map((p) => {
      const a = p.attributes;
      const baseId = p.relationships.base_token.data.id.replace("solana_", "");
      const isBase = baseId === mint;
      const basePrice = Number(a.base_token_price_usd);
      const quotePrice = Number(a.quote_token_price_usd);
      const dex = p.relationships.dex.data.id;
      return {
        name: a.name,
        dex,
        reserve: Number(a.reserve_in_usd),
        isBase,
        basePrice,
        quotePrice,
        price: isBase ? basePrice : quotePrice,
        fee: FEE_BY_DEX[dex] ?? 0.003,
        createdAt: a.pool_created_at,
        volume24h: Number(a.volume_usd?.h24 ?? 0),
      };
    })
    .filter((p) => p.reserve > 0 && p.price > 0 && p.quotePrice > 0);
}

/**
 * Constant-product approximation with greedy allocation across pools.
 * `depthHaircut` scales the sell-side reserve (1 = full reserve, 0.5 = conservative).
 */
function simulateExit(pools, positionUsd, depthHaircut = 1) {
  const active = pools
    .filter((p) => p.reserve > 0 && p.price > 0)
    .map((p) => ({
      ...p,
      X: ((p.reserve / 2) * depthHaircut) / p.basePrice, // base token units
      Y: ((p.reserve / 2) * depthHaircut) / p.quotePrice, // quote token units
      sold: 0,
    }));

  if (!active.length) return null;

  const chunks = 500;
  const chunkUsd = positionUsd / chunks;
  let outUsd = 0;

  for (let i = 0; i < chunks; i++) {
    let best = null;
    let bestRate = -1;

    for (const p of active) {
      let rate;
      let dx;
      if (p.isBase) {
        dx = chunkUsd / p.basePrice;
        rate =
          ((p.Y * p.X) / Math.pow(p.X + p.sold + dx, 2)) *
          p.quotePrice *
          (1 - p.fee) /
          p.basePrice;
      } else {
        dx = chunkUsd / p.quotePrice;
        rate =
          ((p.X * p.Y) / Math.pow(p.Y + p.sold + dx, 2)) *
          p.basePrice *
          (1 - p.fee) /
          p.quotePrice;
      }
      if (rate > bestRate) {
        bestRate = rate;
        best = { p, dx };
      }
    }

    const p = best.p;
    if (p.isBase) {
      const outQuote =
        (p.Y * best.dx * (1 - p.fee)) / (p.X + p.sold + best.dx);
      outUsd += outQuote * p.quotePrice;
    } else {
      const outBase =
        (p.X * best.dx * (1 - p.fee)) / (p.Y + p.sold + best.dx);
      outUsd += outBase * p.basePrice;
    }
    p.sold += best.dx;
  }

  return { outUsd, discount: 1 - outUsd / positionUsd, poolsUsed: active.length };
}

async function jupiterQuote(mint, usd, price, decimals) {
  const amount = Math.round((usd / price) * Math.pow(10, decimals));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const url =
    `${JUP}?inputMint=${mint}&outputMint=${USDC}` +
    `&amount=${amount}&slippageBps=500&restrictIntermediateTokens=true`;
  try {
    const j = await fetchJson(url, { retries: 2, baseDelay: 4_000 });
    if (!j.outAmount) return { error: j.error ?? j.message ?? "no route" };
    return {
      outUsd: Number(j.outAmount) / 1e6,
      impactPct: j.priceImpactPct != null ? Number(j.priceImpactPct) * 100 : null,
      route: (j.routePlan ?? []).map((x) => x.swapInfo?.label).filter(Boolean),
    };
  } catch (err) {
    return { error: String(err.message ?? err).slice(0, 200) };
  }
}

async function analyze({ sym, mint, sizes }) {
  const poolsJson = await fetchJson(`${GT}/networks/solana/tokens/${mint}/pools?page=1`);
  await sleep(2_500);
  let info = null;
  try {
    const infoJson = await fetchJson(`${GT}/networks/solana/tokens/${mint}/info`);
    info = infoJson.data?.attributes ?? null;
  } catch {
    // Token info is optional for the spike.
  }
  await sleep(2_500);

  const pools = buildPools(poolsJson, mint);
  const basePools = pools
    .filter((p) => p.isBase)
    .sort((a, b) => b.reserve - a.reserve);
  const referencePool = basePools[0] ?? pools.sort((a, b) => b.reserve - a.reserve)[0];
  const price = referencePool?.price;
  const decimals = info?.decimals ?? 6;
  const tvl = pools.reduce((s, p) => s + p.reserve, 0);

  const results = [];
  for (const size of sizes) {
    const base = simulateExit(pools, size, 1);
    const conservative = simulateExit(pools, size, 0.5);
    const jup = price ? await jupiterQuote(mint, size, price, decimals) : null;
    await sleep(1_000);
    results.push({
      sizeUsd: size,
      modelUsd: base ? Math.round(base.outUsd) : null,
      modelDiscountPct: base ? +(base.discount * 100).toFixed(2) : null,
      conservativeUsd: conservative ? Math.round(conservative.outUsd) : null,
      conservativeDiscountPct: conservative
        ? +(conservative.discount * 100).toFixed(2)
        : null,
      executableUsd: jup?.outUsd != null ? Math.round(jup.outUsd) : null,
      executableDiscountPct:
        jup?.outUsd != null ? +((1 - jup.outUsd / size) * 100).toFixed(2) : null,
      executableImpactPct: jup?.impactPct != null ? +jup.impactPct.toFixed(2) : null,
      route: jup?.route ?? null,
      error: jup?.error ?? null,
    });
  }

  return {
    sym,
    mint,
    priceUsd: price,
    tvlUsd: Math.round(tvl),
    holders: info?.holders?.count ?? null,
    top10Pct: info?.holders?.distribution_percentage?.top_10
      ? Number(info.holders.distribution_percentage.top_10)
      : null,
    mintAuthority: info?.mint_authority ?? null,
    freezeAuthority: info?.freeze_authority ?? null,
    gtScore: info?.gt_score ?? null,
    pools: basePools.slice(0, 5).map((p) => ({
      name: p.name,
      dex: p.dex,
      reserveUsd: Math.round(p.reserve),
      volume24hUsd: Math.round(p.volume24h),
      createdAt: p.createdAt,
    })),
    results,
  };
}

function fmt(n) {
  if (n == null) return "—";
  return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

function printTable(rows) {
  console.log("\nExit Liquidity — live Solana data");
  console.log("Model = constant-product approximation; Executable = live Jupiter quote");
  console.log("=".repeat(112));
  for (const r of rows) {
    console.log(`\n${r.sym}  $${r.priceUsd}  TVL $${fmt(r.tvlUsd)}  holders ${fmt(r.holders)}  top10 ${r.top10Pct ?? "—"}%`);
    console.log(`  mint authority: ${r.mintAuthority ?? "—"}   freeze authority: ${r.freezeAuthority ?? "—"}   GT score: ${r.gtScore ?? "—"}`);
    console.log(
      "  size".padEnd(14) +
        "model".padStart(14) +
        "model %".padStart(10) +
        "cons.".padStart(14) +
        "cons. %".padStart(9) +
        "exec.".padStart(14) +
        "exec. %".padStart(9)
    );
    for (const x of r.results) {
      console.log(
        `  $${fmt(x.sizeUsd)}`.padEnd(14) +
          `$${fmt(x.modelUsd)}`.padStart(14) +
          `${x.modelDiscountPct ?? "—"}%`.padStart(10) +
          `$${fmt(x.conservativeUsd)}`.padStart(14) +
          `${x.conservativeDiscountPct ?? "—"}%`.padStart(9) +
          `$${fmt(x.executableUsd)}`.padStart(14) +
          `${x.executableDiscountPct ?? "—"}%`.padStart(9)
      );
    }
    if (r.results.some((x) => x.route)) {
      const route = r.results.find((x) => x.route)?.route;
      console.log(`  route sample: ${route.join(" > ")}`);
    }
  }
  console.log("\nData: CoinGecko / GeckoTerminal public API + Jupiter quote API. Not financial advice.");
}

async function main() {
  const args = process.argv.slice(2);
  const save = args.includes("--save");
  const demo = args.includes("--demo");
  const rest = args.filter((a) => !a.startsWith("--"));

  let cases;
  if (demo) {
    cases = DEMO;
  } else if (rest.length >= 2) {
    const [mint, ...sizes] = rest;
    cases = [{ sym: mint.slice(0, 6) + "…", mint, sizes: sizes.map(Number) }];
  } else {
    console.log("Usage:");
    console.log("  node spike/exit-liquidity.mjs --demo [--save]");
    console.log("  node spike/exit-liquidity.mjs <mint> <usd-size> [more sizes]");
    process.exit(1);
  }

  const rows = [];
  for (const c of cases) {
    try {
      const row = await analyze(c);
      rows.push(row);
      console.log(`\n✓ ${c.sym}`);
    } catch (err) {
      console.error(`✗ ${c.sym}: ${err.message ?? err}`);
      rows.push({ sym: c.sym, mint: c.mint, error: String(err.message ?? err) });
    }
  }

  printTable(rows.filter((r) => !r.error));

  if (save) {
    const here = dirname(fileURLToPath(import.meta.url));
    const out = join(here, "results.json");
    await writeFile(
      out,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          source: "CoinGecko/GeckoTerminal public API + Jupiter quote API",
          disclaimer: "Research spike. Estimates, not financial advice.",
          rows,
        },
        null,
        2
      )
    );
    console.log(`\nSaved ${out}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

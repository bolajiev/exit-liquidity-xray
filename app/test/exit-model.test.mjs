import test from "node:test";
import assert from "node:assert/strict";
import { simulateExit, exitCurve, portfolioSummary, riskFlags, feeForDex } from "../lib/exit-model.mjs";
import { normalizePools, priceFromPools } from "../lib/data.mjs";
import { isBase58Address } from "../lib/analyzer.mjs";

const deepPool = (reserve = 2_000_000, price = 1) => [
  { reserve, isBase: true, basePrice: price, quotePrice: 1, fee: 0.003 },
];

test("exit cost grows with position size", () => {
  const small = simulateExit(deepPool(), 1_000, 1);
  const large = simulateExit(deepPool(), 500_000, 1);
  assert.ok(small && large);
  assert.ok(small.discount < large.discount, `${small.discount} should be < ${large.discount}`);
  assert.ok(small.discount < 0.01);
  assert.ok(large.discount > 0.1);
});

test("conservative case is never more optimistic than base", () => {
  for (const size of [1_000, 50_000, 500_000]) {
    const base = simulateExit(deepPool(), size, 1);
    const conservative = simulateExit(deepPool(), size, 0.5);
    assert.ok(conservative.discount >= base.discount - 1e-9);
    assert.ok(conservative.outUsd <= base.outUsd + 1e-6);
  }
});

test("tiny sells are close to mark-to-market minus fee", () => {
  const result = simulateExit(deepPool(), 100, 1);
  assert.ok(result.discount > 0);
  assert.ok(result.discount < 0.005);
});

test("no pools and invalid sizes are handled", () => {
  assert.equal(simulateExit([], 1_000, 1), null);
  assert.equal(simulateExit(deepPool(), 0, 1), null);
  assert.equal(simulateExit(deepPool(), -5, 1), null);
});

test("multiple pools are routed greedily", () => {
  const pools = [
    { reserve: 100_000, isBase: true, basePrice: 1, quotePrice: 1, fee: 0.003 },
    { reserve: 2_000_000, isBase: true, basePrice: 1, quotePrice: 1, fee: 0.003 },
  ];
  const result = simulateExit(pools, 100_000, 1);
  assert.ok(result.outUsd > 0 && result.discount < 0.2);
});

test("exit curve is monotonic and includes full size", () => {
  const curve = exitCurve(deepPool(), 100_000, [0.1, 0.5, 1]);
  assert.equal(curve.length, 3);
  assert.equal(curve.at(-1).sizeUsd, 100_000);
  assert.ok(curve[0].modelDiscountPct < curve.at(-1).modelDiscountPct);
});

test("portfolio summary rolls up holdings", () => {
  const holdings = [
    { paperUsd: 1_000, realizableUsd: 980, conservativeUsd: 960, executableUsd: 990, discountPct: 2 },
    { paperUsd: 1_000, realizableUsd: 800, conservativeUsd: 750, executableUsd: 780, discountPct: 20 },
  ];
  const s = portfolioSummary(holdings);
  assert.equal(s.paperUsd, 2_000);
  assert.equal(s.realizableUsd, 1_780);
  assert.equal(s.exitCostUsd, 220);
  assert.equal(s.exitCostPct, 11);
  assert.equal(s.liquidNowShare, 50);
});

test("risk flags call out authority and concentration", () => {
  const flags = riskFlags({
    info: { mintAuthority: "abc", freezeAuthority: "no", top10Pct: 88, gtScore: 40, holders: 200 },
    tvlUsd: 20_000,
    volume24hUsd: 100,
    discountPct: 33,
    pools: [],
  });
  const labels = flags.map((f) => f.label);
  assert.ok(labels.includes("Mint authority live"));
  assert.ok(labels.includes("Top 10 holders 88%"));
  assert.ok(labels.includes("Thin holder base"));
  assert.ok(labels.includes("Low GT score"));
  assert.ok(flags.some((f) => f.severity === "danger"));
});

test("revoked authorities are not reported as live", () => {
  const flags = riskFlags({
    info: { mintAuthority: "no", freezeAuthority: "no", top10Pct: 10, gtScore: null, holders: null },
    tvlUsd: 1_000_000,
    volume24hUsd: 100_000,
    discountPct: 0.4,
    pools: [],
  });
  assert.deepEqual(flags, []);
});

test("known DEX fees are used, unknown DEXes default to 0.3%", () => {
  assert.equal(feeForDex("pump-fun"), 0.01);
  assert.equal(feeForDex("RAYDIUM"), 0.0025);
  assert.equal(feeForDex("new-dex"), 0.003);
});

test("GeckoTerminal payloads normalize into model pools", () => {
  const payload = {
    data: [
      {
        id: "solana_pool1",
        attributes: {
          name: "TRUMP / USDC",
          base_token_price_usd: "0.8",
          quote_token_price_usd: "1",
          reserve_in_usd: "1000000",
          volume_usd: { h24: "250000" },
          pool_created_at: "2025-01-01T00:00:00Z",
        },
        relationships: {
          base_token: { data: { id: "solana_mint123" } },
          dex: { data: { id: "orca" } },
        },
      },
    ],
  };
  const pools = normalizePools(payload, "mint123");
  assert.equal(pools.length, 1);
  assert.equal(pools[0].isBase, true);
  assert.equal(pools[0].reserve, 1_000_000);
  assert.equal(pools[0].fee, 0.003);
  assert.equal(priceFromPools(pools, "mint123"), 0.8);
});

test("base58 validation rejects malformed addresses", () => {
  const good = "6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN";
  assert.equal(isBase58Address(good), true);
  assert.equal(isBase58Address("0x123"), false);
  assert.equal(isBase58Address("not-an-address"), false);
});

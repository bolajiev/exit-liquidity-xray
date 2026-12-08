/**
 * Deterministic sample portfolio used by the no-wallet demo.
 * Pool snapshots come from the 1 Dec 2026 feasibility spike; live data is
 * fetched by default and this snapshot is only used if upstream calls fail.
 */
export const SAMPLE_HOLDINGS = [
  { symbol: "TRUMP", mint: "6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN", usd: 300_000 },
  { symbol: "USELESS", mint: "Dz9mQ9NzkBcCsuGPFJ3r1bS4wgqKMHBPiVuniW8Mbonk", usd: 250_000 },
  { symbol: "geeg", mint: "FFGYqqDdULAQfjg1uUm1usfE8fJSLyKnVBpqZsPGpump", usd: 50_000 },
  { symbol: "SOL", mint: "So11111111111111111111111111111111111111112", usd: 100_000 },
  { symbol: "JUP", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", usd: 50_000 },
];

const pool = (name, dex, reserve, price, volume, createdAt, isBase = true) => ({
  name,
  dex,
  reserve,
  basePrice: isBase ? price : 1,
  quotePrice: isBase ? 1 : price,
  isBase,
  price,
  fee: dex === "pump-fun" ? 0.01 : dex === "orca" || dex === "meteora" ? 0.003 : 0.0025,
  createdAt,
  volume24h: volume,
});

export const SNAPSHOT = {
  TRUMP: {
    priceUsd: 0.875424202,
    info: { symbol: "TRUMP", decimals: 6, holders: 693698, top10Pct: 88.0558, gtScore: 87.01, mintAuthority: "no", freezeAuthority: "no" },
    pools: [
      pool("TRUMP / USDC", "meteora", 3_846_985, 0.875424202, 9_322_954, "2025-01-18T06:53:58Z"),
      pool("TRUMP / USDC", "meteora", 3_474_163, 0.875424202, 1_416_051, "2025-01-18T10:39:31Z"),
      pool("TRUMP / USDC", "orca", 622_921, 0.875424202, 584_199, "2025-08-06T16:49:01Z"),
      pool("TRUMP / USDC", "raydium-clmm", 619_109, 0.875424202, 1_497_859, "2025-01-21T00:02:02Z"),
    ],
  },
  USELESS: {
    priceUsd: 0.09599899933,
    info: { symbol: "USELESS", decimals: 6, holders: 70840, top10Pct: 39.1712, gtScore: 71.46, mintAuthority: "no", freezeAuthority: "no" },
    pools: [
      pool("USELESS / SOL", "raydium", 2_740_535, 0.09599899933, 1_646_128, "2026-05-01T00:03:14Z"),
      pool("USELESS / SOL", "orca", 467_359, 0.09599899933, 294_409, "2025-05-11T17:27:28Z"),
      pool("USELESS / SOL", "meteora", 273_451, 0.09599899933, 605_317, "2026-05-01T00:03:14Z"),
    ],
  },
  geeg: {
    priceUsd: 0.00007076159702,
    info: { symbol: "geeg", decimals: 6, holders: 1379, top10Pct: 34.4207, gtScore: 71.95, mintAuthority: "no", freezeAuthority: "no" },
    pools: [
      pool("geeg / SOL", "pumpswap", 20_422, 0.00007076159702, 1_510_332, "2026-11-30T21:07:33Z"),
      pool("geeg / SOL", "pump-fun", 6_272, 0.00007076159702, 33_649, "2026-11-30T20:56:28Z"),
      pool("geeg / SOL", "meteora", 2_392, 0.00007076159702, 97_907, "2026-11-30T21:27:41Z"),
      pool("geeg / SOL", "meteora", 442, 0.00007076159702, 6_853, "2026-11-30T21:26:32Z"),
    ],
  },
  SOL: {
    priceUsd: 180,
    info: { symbol: "SOL", decimals: 9, holders: null, top10Pct: null, gtScore: 100, mintAuthority: "no", freezeAuthority: "no" },
    pools: [pool("SOL / USDC", "orca", 80_000_000, 180, 400_000_000, "2022-01-01T00:00:00Z")],
  },
  JUP: {
    priceUsd: 0.6,
    info: { symbol: "JUP", decimals: 6, holders: null, top10Pct: null, gtScore: 90, mintAuthority: "no", freezeAuthority: "no" },
    pools: [pool("JUP / USDC", "orca", 20_000_000, 0.6, 30_000_000, "2024-01-31T00:00:00Z")],
  },
};

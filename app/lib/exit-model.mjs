/**
 * Exit-liquidity model (pure functions, no I/O).
 *
 * Pools are modelled as constant-product curves with a fee. A sell is split
 * into small chunks and each chunk is routed to the pool with the best
 * marginal USD output. `depthHaircut` shrinks both reserves to account for
 * concentrated liquidity (CLMM/DLMM), locked liquidity and fragmentation.
 *
 * This is an estimate, not a promise: see the methodology page in the UI.
 */

export const FEE_BY_DEX = Object.freeze({
  raydium: 0.0025,
  "raydium-clmm": 0.0025,
  orca: 0.003,
  meteora: 0.003,
  pumpswap: 0.0025,
  "pump-fun": 0.01,
  phoenix: 0.0005,
  bisonfi: 0.0025,
  vaporstube: 0.003,
  "meteora-dlmm": 0.003,
  "raydium-cpmm": 0.0025,
});

export function feeForDex(dex) {
  return FEE_BY_DEX[String(dex ?? "").toLowerCase()] ?? 0.003;
}

/**
 * @param {Array<{reserve:number,isBase:boolean,basePrice:number,quotePrice:number,fee:number}>} pools
 * @param {number} positionUsd size of the sell in USD
 * @param {number} depthHaircut 1 = full reserves, 0.5 = conservative
 * @returns {{outUsd:number,discount:number,poolsUsed:number}|null}
 */
export function simulateExit(pools, positionUsd, depthHaircut = 1) {
  if (!Number.isFinite(positionUsd) || positionUsd <= 0) return null;

  const active = (pools ?? [])
    .filter((p) => p && p.reserve > 0 && p.basePrice > 0 && p.quotePrice > 0)
    .map((p) => ({
      X: ((p.reserve / 2) * depthHaircut) / p.basePrice,
      Y: ((p.reserve / 2) * depthHaircut) / p.quotePrice,
      basePrice: p.basePrice,
      quotePrice: p.quotePrice,
      isBase: Boolean(p.isBase),
      fee: Number.isFinite(p.fee) ? p.fee : 0.003,
      sold: 0,
    }));

  if (!active.length) return null;

  const chunks = 400;
  const chunkUsd = positionUsd / chunks;
  let outUsd = 0;

  for (let i = 0; i < chunks; i += 1) {
    let best = null;
    let bestRate = -Infinity;

    for (const pool of active) {
      let dx;
      let rate;
      if (pool.isBase) {
        dx = chunkUsd / pool.basePrice;
        rate =
          ((pool.Y * pool.X) / (pool.X + pool.sold + dx) ** 2) *
          pool.quotePrice *
          (1 - pool.fee) /
          pool.basePrice;
      } else {
        dx = chunkUsd / pool.quotePrice;
        rate =
          ((pool.X * pool.Y) / (pool.Y + pool.sold + dx) ** 2) *
          pool.basePrice *
          (1 - pool.fee) /
          pool.quotePrice;
      }
      if (rate > bestRate) {
        bestRate = rate;
        best = { pool, dx };
      }
    }

    const { pool, dx } = best;
    if (pool.isBase) {
      outUsd += ((pool.Y * dx * (1 - pool.fee)) / (pool.X + pool.sold + dx)) * pool.quotePrice;
    } else {
      outUsd += ((pool.X * dx * (1 - pool.fee)) / (pool.Y + pool.sold + dx)) * pool.basePrice;
    }
    pool.sold += dx;
  }

  return {
    outUsd,
    discount: Math.max(0, Math.min(1, 1 - outUsd / positionUsd)),
    poolsUsed: active.length,
  };
}

/** Exit curve: how the discount grows as the position size grows. */
export function exitCurve(pools, positionUsd, fractions = [0.05, 0.1, 0.25, 0.5, 0.75, 1]) {
  return fractions.map((fraction) => {
    const size = positionUsd * fraction;
    const base = simulateExit(pools, size, 1);
    const conservative = simulateExit(pools, size, 0.5);
    const round = (v) => (v == null ? null : Math.round(v));
    return {
      fraction,
      sizeUsd: round(size),
      modelUsd: round(base?.outUsd),
      modelDiscountPct: base ? +(base.discount * 100).toFixed(2) : null,
      conservativeUsd: round(conservative?.outUsd),
      conservativeDiscountPct: conservative ? +(conservative.discount * 100).toFixed(2) : null,
    };
  });
}

/**
 * Portfolio roll-up. `holdings` are already-analyzed positions.
 * "Liquid now" = positions that can exit within 2% impact at full size.
 */
export function portfolioSummary(holdings) {
  const sum = (key) => holdings.reduce((acc, h) => acc + (Number(h[key]) || 0), 0);
  const paperUsd = sum("paperUsd");
  const realizableUsd = sum("realizableUsd");
  const conservativeUsd = sum("conservativeUsd");
  const executableUsd = holdings.some((h) => Number.isFinite(h.executableUsd))
    ? sum("executableUsd")
    : null;
  const liquidPaperUsd = holdings
    .filter((h) => h.discountPct != null && h.discountPct <= 2)
    .reduce((acc, h) => acc + (Number(h.paperUsd) || 0), 0);

  return {
    positions: holdings.length,
    paperUsd,
    realizableUsd,
    conservativeUsd,
    executableUsd,
    exitCostUsd: paperUsd - realizableUsd,
    exitCostPct: paperUsd > 0 ? +(((paperUsd - realizableUsd) / paperUsd) * 100).toFixed(2) : 0,
    liquidNowShare: paperUsd > 0 ? +((liquidPaperUsd / paperUsd) * 100).toFixed(2) : 0,
  };
}

/** Human-readable risk flags derived from CoinGecko token/pool data. */
export function riskFlags({ info = {}, tvlUsd = 0, volume24hUsd = 0, discountPct = 0, pools = [] }) {
  const flags = [];
  const add = (label, severity = "warn") => flags.push({ label, severity });
  const top10 = info.top10Pct != null ? Number(info.top10Pct) : NaN;
  const score = info.gtScore != null ? Number(info.gtScore) : NaN;
  const holders = info.holders != null ? Number(info.holders) : NaN;

  const authorityLive = (value) =>
    Boolean(value) && !["no", "false", "none", "null", "revoked", "-", "0"].includes(String(value).toLowerCase());
  if (authorityLive(info.mintAuthority)) add("Mint authority live", "danger");
  if (authorityLive(info.freezeAuthority)) add("Freeze authority live", "danger");
  if (Number.isFinite(top10) && top10 >= 50) add(`Top 10 holders ${top10.toFixed(0)}%`, "danger");
  else if (Number.isFinite(top10) && top10 >= 30) add(`Top 10 holders ${top10.toFixed(0)}%`);
  if (Number.isFinite(holders) && holders < 1000) add("Thin holder base");
  if (Number.isFinite(score) && score < 60) add("Low GT score");
  if (tvlUsd < 100_000) add("Thin indexed liquidity");
  if (tvlUsd > 0 && volume24hUsd / tvlUsd < 0.05) add("Low 24h volume vs TVL");
  if (discountPct >= 10) add(`Exit cost ${discountPct.toFixed(0)}%`, "danger");
  else if (discountPct >= 2) add(`Exit cost ${discountPct.toFixed(0)}%`);

  const newest = pools
    .map((p) => p.createdAt)
    .filter(Boolean)
    .sort()
    .at(-1);
  if (newest && Date.now() - new Date(newest).getTime() < 30 * 24 * 60 * 60 * 1000) {
    add("Pools younger than 30 days");
  }
  return flags;
}

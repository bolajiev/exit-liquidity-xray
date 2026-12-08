import { exitCurve, portfolioSummary, riskFlags, simulateExit } from "./exit-model.mjs";
import {
  getJupiterQuote,
  getLivePrice,
  getPools,
  getTokenInfo,
  getWalletHoldings,
  priceFromPools,
  HAS_CG_KEY,
} from "./data.mjs";
import { SAMPLE_HOLDINGS, SNAPSHOT } from "./sample.mjs";

const round = (v) => (Number.isFinite(v) ? Math.round(v) : null);
const pct = (v) => (Number.isFinite(v) ? +(v * 100).toFixed(2) : null);
const explorer = (mint) => `https://explorer.solana.com/address/${mint}`;

function isBase58Address(value) {
  return typeof value === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);
}

/**
 * Analyze one position from live CoinGecko/GeckoTerminal pool data.
 * `fallback` is the 1 Dec snapshot, used only when upstream is unavailable.
 */
async function analyzePosition(position, { includeQuote, notice }, fallback) {
  const { mint, symbol, usd, balance, decimals = 6 } = position;
  let pools = [];
  let info = {};
  let usedFallback = false;

  try {
    pools = await getPools(mint);
    info = await getTokenInfo(mint);
  } catch (err) {
    notice(`Market data unavailable for ${symbol ?? mint.slice(0, 6)}: ${err.message}; using 1 Dec snapshot.`);
    usedFallback = true;
  }

  if (!pools.length && fallback) {
    pools = fallback.pools;
    info = { ...fallback.info, ...info };
    usedFallback = true;
  }
  if (!pools.length) {
    return {
      symbol: symbol ?? info.symbol ?? mint.slice(0, 6),
      mint,
      unanalyzable: true,
      error: "No indexed Solana pools found for this token",
      paperUsd: round(usd),
      explorerUrl: explorer(mint),
    };
  }

  let priceUsd = priceUsdFor(position, pools, fallback);
  if (usedFallback || !priceUsd) {
    const livePrice = await getLivePrice(mint).catch(() => null);
    if (livePrice) priceUsd = livePrice;
  }
  if (!Number.isFinite(priceUsd) || priceUsd <= 0 || !(usd > 0)) {
    return {
      symbol: symbol ?? info.symbol ?? "?",
      mint,
      unanalyzable: true,
      error: "No usable price for this position",
      paperUsd: round(usd),
      explorerUrl: explorer(mint),
    };
  }

  const base = simulateExit(pools, usd, 1);
  const conservative = simulateExit(pools, usd, 0.5);
  const tokenDecimals = decimals ?? info.decimals ?? 6;
  const quote = includeQuote ? await getJupiterQuote(mint, usd, priceUsd, tokenDecimals) : null;
  let executableUsd = quote?.outUsd != null && Number.isFinite(quote.outUsd) ? quote.outUsd : null;
  let quoteError = quote?.error ?? null;

  // A quote built from a stale price would compare apples with oranges. If the
  // implied execution price differs materially from our price reference, show
  // the gap as a notice instead of pretending the quote is an exit value.
  if (executableUsd != null && quote?.amountIn) {
    const tradedTokens = quote.amountIn / 10 ** Math.min(18, tokenDecimals);
    const impliedPrice = tradedTokens > 0 ? executableUsd / tradedTokens : null;
    // Back out the impact so we compare like-for-like reference prices:
    // a large sell realizes less per token even with a perfectly fresh price.
    const impact = Math.min(0.95, Math.max(0, Number(quote.impactPct ?? 0) / 100));
    const quoteReferencePrice = impliedPrice != null && impact < 1 ? impliedPrice / (1 - impact) : null;
    if (quoteReferencePrice > 0 && Math.abs(quoteReferencePrice / priceUsd - 1) > 0.2) {
      notice(
        `Executable quote skipped for ${symbol ?? mint.slice(0, 6)}: price reference is stale ` +
          `(model $${priceUsd.toPrecision(4)} vs quote $${quoteReferencePrice.toPrecision(4)}).`,
      );
      executableUsd = null;
      quoteError = "Price reference mismatch";
    }
  }

  const discountPct = base ? pct(base.discount) : null;
  const tvlUsd = pools.reduce((sum, p) => sum + p.reserve, 0);
  const volume24hUsd = pools.reduce((sum, p) => sum + p.volume24h, 0);

  return {
    symbol: info.symbol ?? symbol ?? "?",
    name: info.name ?? null,
    image: info.image ?? null,
    mint,
    balance: Number.isFinite(balance) ? balance : usd / priceUsd,
    priceUsd: +priceUsd.toPrecision(8),
    paperUsd: round(usd),
    realizableUsd: round(base?.outUsd),
    conservativeUsd: round(conservative?.outUsd),
    executableUsd: round(executableUsd),
    discountPct,
    conservativeDiscountPct: conservative ? pct(conservative.discount) : null,
    executableDiscountPct: executableUsd != null ? +((1 - executableUsd / usd) * 100).toFixed(2) : null,
    executableImpactPct: quote?.impactPct != null ? +quote.impactPct.toFixed(2) : null,
    route: quote?.route ?? null,
    quoteError,
    tvlUsd: round(tvlUsd),
    volume24hUsd: round(volume24hUsd),
    curve: exitCurve(pools, usd),
    pools: pools.slice(0, 6).map((p) => ({
      name: p.name,
      dex: p.dex,
      reserveUsd: round(p.reserve),
      volume24hUsd: round(p.volume24h),
      createdAt: p.createdAt,
      feePct: +(p.fee * 100).toFixed(3),
    })),
    security: {
      holders: info.holders ?? null,
      top10Pct: info.top10Pct != null ? +info.top10Pct.toFixed(2) : null,
      gtScore: info.gtScore != null ? +info.gtScore.toFixed(1) : null,
      mintAuthority: info.mintAuthority ?? null,
      freezeAuthority: info.freezeAuthority ?? null,
      coingeckoId: info.coingeckoId ?? null,
    },
    flags: riskFlags({ info, tvlUsd, volume24hUsd, discountPct: discountPct ?? 0, pools }),
    usedFallback,
    explorerUrl: explorer(mint),
  };
}

function priceUsdFor(position, pools, fallback) {
  if (position.priceUsd > 0) return position.priceUsd;
  return priceFromPools(pools, position.mint) ?? fallback?.priceUsd ?? null;
}

/** Main entry point used by the HTTP layer. */
export async function analyze(input = {}) {
  const mode = ["sample", "wallet", "token"].includes(input.mode) ? input.mode : "sample";
  const includeQuote = input.includeQuote !== false;
  const notices = [];
  const notice = (msg) => notices.push(msg);
  let positions = [];
  let source = { market: HAS_CG_KEY ? "coingecko-pro" : "geckoterminal", balances: "sample" };

  if (mode === "sample") {
    positions = SAMPLE_HOLDINGS.map((h) => ({
      ...h,
      decimals: SNAPSHOT[h.symbol]?.info?.decimals ?? 6,
    }));
  } else if (mode === "token") {
    const mint = String(input.mint ?? "").trim();
    if (!isBase58Address(mint)) throw new Error("Enter a valid Solana token mint (base58, 32–44 characters).");
    const usd = Number(input.amountUsd);
    if (!Number.isFinite(usd) || usd <= 0) throw new Error("Position size in USD must be greater than zero.");
    positions = [{ mint, symbol: "TOKEN", usd }];
  } else {
    const address = String(input.address ?? "").trim();
    if (!isBase58Address(address)) throw new Error("Enter a valid Solana wallet address (base58, 32–44 characters).");
    const result = await getWalletHoldings(address);
    source = { ...source, balances: result.source ?? "solana-rpc" };
    positions = result.holdings.map((h) => ({
      mint: h.mint,
      symbol: h.symbol,
      usd: h.usd,
      balance: h.balance,
      priceUsd: h.priceUsd,
      decimals: h.decimals,
    }));
    if (!positions.length) notice("No holdings with a known USD price were found in this wallet.");
  }

  const holdings = [];
  for (const position of positions.slice(0, 12)) {
    try {
      holdings.push(
        await analyzePosition(position, { includeQuote, notice }, SNAPSHOT[position.symbol]),
      );
    } catch (err) {
      notice(`Skipped ${position.symbol ?? position.mint.slice(0, 6)}: ${err.message}`);
    }
  }

  const analyzable = holdings.filter((h) => !h.unanalyzable);
  const summary = portfolioSummary(analyzable);
  const latest = holdings
    .map((h) => h.usedFallback ? h : null)
    .filter(Boolean)
    .length;
  if (latest) notice(`${latest} position(s) used the 1 Dec 2026 snapshot because live data was unavailable.`);

  return {
    generatedAt: new Date().toISOString(),
    mode,
    source,
    summary,
    holdings,
    notices,
    disclaimer: "Estimates only, not financial advice. Model, conservative and executable figures are point-in-time.",
  };
}

export { isBase58Address };

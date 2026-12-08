/**
 * Data adapters.
 *
 * Primary source: CoinGecko Pro API (x-cg-pro-api-key), used when
 * COINGECKO_API_KEY is set — wallet balances, token info, pools.
 * Keyless fallback: CoinGecko's public GeckoTerminal API for market data,
 * Solana public RPC for wallet holdings, Jupiter price API for ranking.
 * Jupiter quotes are always used as a live executable cross-check.
 */
import { cached } from "./cache.mjs";
import { feeForDex } from "./exit-model.mjs";

export const CG_KEY = process.env.COINGECKO_API_KEY?.trim() || "";
export const HAS_CG_KEY = Boolean(CG_KEY);
export const CG_BASE = "https://pro-api.coingecko.com/api/v3";
export const GT_BASE = "https://api.geckoterminal.com/api/v2";
export const RPC_URL = "https://api.mainnet-beta.solana.com";
export const JUP_BASE = "https://lite-api.jup.ag";
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const SOL_MINT = "So11111111111111111111111111111111111111112";

const TOKEN_PROGRAMS = [
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
];

function headers() {
  const h = { accept: "application/json", "user-agent": "exit-liquidity-xray/0.1" };
  if (HAS_CG_KEY) h["x-cg-pro-api-key"] = CG_KEY;
  return h;
}

export async function fetchJson(url, { retries = 2, timeout = 10_000, ...init } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: { ...headers(), ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(timeout),
      });
      const text = await res.text();
      let body;
      try {
        body = JSON.parse(text);
      } catch {
        body = { raw: text.slice(0, 500) };
      }
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`${res.status} from ${new URL(url).host}`);
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
          continue;
        }
      }
      if (!res.ok) throw new Error(`${res.status} ${body?.error ?? body?.raw ?? ""}`.trim());
      return body;
    } catch (err) {
      lastError = err;
      if (attempt < retries && !String(err.message).startsWith("4")) {
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

/** Normalize both CoinGecko Pro and GeckoTerminal pool payloads. */
export function normalizePools(json, mint) {
  const rows = Array.isArray(json?.data) ? json.data : [];
  return rows
    .map((row) => {
      const a = row.attributes ?? {};
      const baseId = String(row.relationships?.base_token?.data?.id ?? "").replace(/^solana_/, "");
      const isBase = baseId === mint;
      const dex = row.relationships?.dex?.data?.id ?? a.dex ?? "unknown";
      return {
        address: String(row.id ?? "").replace(/^solana_/, ""),
        name: a.name ?? `${a.base_token_symbol ?? "?"}/${a.quote_token_symbol ?? "?"}`,
        dex,
        reserve: Number(a.reserve_in_usd ?? 0),
        basePrice: Number(a.base_token_price_usd ?? 0),
        quotePrice: Number(a.quote_token_price_usd ?? 0),
        isBase,
        price: isBase ? Number(a.base_token_price_usd ?? 0) : Number(a.quote_token_price_usd ?? 0),
        fee: feeForDex(dex),
        createdAt: a.pool_created_at ?? null,
        volume24h: Number(a.volume_usd?.h24 ?? 0),
      };
    })
    .filter((p) => p.reserve > 0 && p.price > 0 && p.quotePrice > 0 && p.basePrice > 0)
    .sort((a, b) => b.reserve - a.reserve);
}

export function normalizeInfo(json) {
  const a = json?.data?.attributes ?? {};
  return {
    symbol: a.symbol ?? null,
    name: a.name ?? null,
    decimals: Number.isInteger(a.decimals) ? a.decimals : 6,
    image: a.image_url ?? a.image?.large ?? null,
    gtScore: a.gt_score != null ? Number(a.gt_score) : null,
    holders: a.holders?.count != null ? Number(a.holders.count) : null,
    top10Pct: a.holders?.distribution_percentage?.top_10 != null
      ? Number(a.holders.distribution_percentage.top_10)
      : null,
    mintAuthority: a.mint_authority ?? null,
    freezeAuthority: a.freeze_authority ?? null,
    coingeckoId: a.coingecko_coin_id ?? null,
    updatedAt: a.holders?.last_updated ?? null,
  };
}

export function marketPaths(mint) {
  return HAS_CG_KEY
    ? {
        pools: `${CG_BASE}/onchain/networks/solana/tokens/${mint}/pools`,
        info: `${CG_BASE}/onchain/networks/solana/tokens/${mint}/info`,
      }
    : {
        pools: `${GT_BASE}/networks/solana/tokens/${mint}/pools?page=1`,
        info: `${GT_BASE}/networks/solana/tokens/${mint}/info`,
      };
}

export async function getPools(mint) {
  const { pools } = marketPaths(mint);
  return cached(`pools:${mint}`, 5 * 60_000, async () => normalizePools(await fetchJson(pools), mint));
}

export async function getTokenInfo(mint) {
  const { info } = marketPaths(mint);
  return cached(`info:${mint}`, 10 * 60_000, async () => {
    try {
      return normalizeInfo(await fetchJson(info));
    } catch {
      return {};
    }
  });
}

/** Best available USD price for the target mint from pool data. */
export function priceFromPools(pools, mint) {
  const base = pools.filter((p) => p.isBase).sort((a, b) => b.reserve - a.reserve)[0];
  if (base) return base.basePrice;
  const any = pools.sort((a, b) => b.reserve - a.reserve)[0];
  return any?.price ?? null;
}

/** CoinGecko Analyst wallet balances (primary when a key is configured). */
async function coinGeckoBalances(address) {
  const url = `${CG_BASE}/onchain/wallets/${address}/balances?networks=solana&sort=value_usd_desc&per_page=50&value_usd_min=10`;
  const json = await cached(`cg-bal:${address}`, 90_000, () => fetchJson(url));
  const rows = json?.data?.attributes?.balances ?? [];
  return rows
    .map((b) => ({
      mint: b.address,
      symbol: b.symbol ?? "?",
      name: b.name ?? null,
      decimals: Number(b.decimals ?? 6),
      balance: Number(b.balance ?? Number(b.balance_raw ?? 0) / 10 ** Number(b.decimals ?? 6)),
      priceUsd: Number(b.price_usd ?? 0),
      usd: Number(b.value_usd ?? 0),
      source: "coingecko-analyst",
    }))
    .filter((h) => h.mint && h.usd > 0);
}

async function rpcPost(method, params) {
  const json = await fetchJson(RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (json.error) throw new Error(json.error.message ?? "RPC error");
  return json.result;
}

/** Keyless wallet holdings: Solana RPC + Jupiter batched prices. */
async function rpcBalances(address) {
  const [byProgram, solLamports] = await Promise.all([
    Promise.all(
      TOKEN_PROGRAMS.map((programId) =>
        rpcPost("getTokenAccountsByOwner", [
          address,
          { programId },
          { encoding: "jsonParsed", commitment: "confirmed" },
        ]).catch(() => ({ value: [] })),
      ),
    ),
    rpcPost("getBalance", [address]).catch(() => null),
  ]);

  const byMint = new Map();
  for (const group of byProgram) {
    for (const entry of group.value ?? []) {
      const info = entry?.account?.data?.parsed?.info;
      const amount = Number(info?.tokenAmount?.amount ?? 0);
      const decimals = Number(info?.tokenAmount?.decimals ?? 0);
      if (!info?.mint || amount <= 0) continue;
      const balance = amount / 10 ** decimals;
      const prev = byMint.get(info.mint);
      if (!prev || balance > prev.balance) {
        byMint.set(info.mint, { mint: info.mint, balance, decimals, symbol: "?", usd: 0, priceUsd: 0, source: "solana-rpc" });
      }
    }
  }

  if (solLamports?.value > 0) {
    byMint.set(SOL_MINT, {
      mint: SOL_MINT,
      balance: solLamports.value / 1e9,
      decimals: 9,
      symbol: "SOL",
      usd: 0,
      priceUsd: 0,
      source: "solana-rpc",
    });
  }

  const holdings = [...byMint.values()];
  if (!holdings.length) return { holdings: [], priceSource: "solana-rpc" };

  const prices = await getLivePrices(holdings.map((h) => h.mint));

  for (const h of holdings) {
    const p = prices?.[h.mint];
    h.priceUsd = Number(p?.usdPrice ?? 0);
    h.usd = h.priceUsd * h.balance;
    h.symbol = p?.symbol ?? (h.mint === SOL_MINT ? "SOL" : "?");
  }
  return {
    holdings: holdings.filter((h) => h.usd >= 10).sort((a, b) => b.usd - a.usd).slice(0, 12),
    priceSource: "jupiter-price",
  };
}

/** Batched live USD prices (Jupiter), used for ranking and fallback pricing. */
export async function getLivePrices(mints) {
  const ids = [...new Set(mints.filter(Boolean))].join(",");
  if (!ids) return {};
  return cached(`jup-prices:${ids.slice(0, 300)}`, 60_000, async () => {
    try {
      return await fetchJson(`${JUP_BASE}/price/v3?ids=${ids}`);
    } catch {
      return {};
    }
  });
}

export async function getLivePrice(mint) {
  const prices = await getLivePrices([mint]);
  const value = Number(prices?.[mint]?.usdPrice ?? 0);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export async function getWalletHoldings(address) {
  if (HAS_CG_KEY) {
    try {
      return { holdings: await coinGeckoBalances(address), source: "coingecko-analyst" };
    } catch {
      // Fall through to the keyless path rather than breaking the demo.
    }
  }
  const result = await rpcBalances(address);
  return { ...result, source: "solana-rpc" };
}

export async function getJupiterQuote(mint, positionUsd, priceUsd, decimals) {
  if (process.env.DISABLE_JUPITER) return null;
  const amount = Math.round((positionUsd / priceUsd) * 10 ** Math.min(18, Math.max(0, decimals)));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const url =
    `${JUP_BASE}/swap/v1/quote?inputMint=${mint}&outputMint=${USDC_MINT}` +
    `&amount=${amount}&slippageBps=500&restrictIntermediateTokens=true`;
  return cached(`jup-quote:${url}`, 30_000, async () => {
    try {
      const q = await fetchJson(url, { retries: 1, timeout: 12_000 });
      if (!q?.outAmount) return { error: q?.error ?? q?.message ?? "no route" };
      return {
        outUsd: Number(q.outAmount) / 1e6,
        impactPct: q.priceImpactPct != null ? Number(q.priceImpactPct) * 100 : null,
        route: (q.routePlan ?? []).map((x) => x.swapInfo?.label).filter(Boolean).slice(0, 6),
        amountIn: amount,
      };
    } catch (err) {
      return { error: String(err.message ?? err).slice(0, 160) };
    }
  });
}

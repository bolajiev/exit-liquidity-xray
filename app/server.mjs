import http from "node:http";
import { handleRequest } from "./lib/handler.mjs";
import { HAS_CG_KEY } from "./lib/data.mjs";

const PORT = Number(process.env.PORT ?? 3000);

const server = http.createServer(handleRequest);

server.listen(PORT, () => {
  console.log(`Exit Liquidity X-Ray running at http://localhost:${PORT}`);
  console.log(
    HAS_CG_KEY
      ? "Data mode: CoinGecko Analyst key detected (pro-api.coingecko.com)."
      : "Data mode: public fallback (GeckoTerminal + Solana RPC + Jupiter). Set COINGECKO_API_KEY for Analyst data.",
  );
});

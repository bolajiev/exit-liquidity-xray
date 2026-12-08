/**
 * Shared request handler. Used by the local Node server and by the Vercel
 * serverless function in api/index.mjs, so dev and deployed behaviour match.
 */
import { readFile, stat } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { analyze } from "./analyzer.mjs";
import { buildExitPlan } from "./exit-plan.mjs";
import { HAS_CG_KEY } from "./data.mjs";

const PUBLIC = fileURLToPath(new URL("../public/", import.meta.url));

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "content-type": type,
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 64_000) throw new Error("Request body too large");
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function serveStatic(res, pathname) {
  const relative = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
  let file = join(PUBLIC, relative === "/" || relative === "\\" ? "index.html" : relative);
  if (!file.startsWith(PUBLIC)) return send(res, 403, { error: "Forbidden" });
  try {
    const info = await stat(file);
    if (info.isDirectory()) file = join(file, "index.html");
    const body = await readFile(file);
    return send(res, 200, body, TYPES[extname(file)] ?? "application/octet-stream");
  } catch {
    if (!extname(pathname)) {
      const body = await readFile(join(PUBLIC, "index.html"));
      return send(res, 200, body, TYPES[".html"]);
    }
    return send(res, 404, { error: "Not found" });
  }
}

export async function handleRequest(req, res) {
  try {
    const { pathname } = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

    if (req.method === "GET" && pathname === "/api/health") {
      return send(res, 200, {
        ok: true,
        time: new Date().toISOString(),
        dataMode: HAS_CG_KEY ? "coingecko-analyst" : "public-fallback",
        note: HAS_CG_KEY
          ? "Wallet balances and market data via CoinGecko Pro API."
          : "Set COINGECKO_API_KEY to use the Analyst plan; public GeckoTerminal + Solana RPC fallback active.",
      });
    }

    if (req.method === "POST" && pathname === "/api/analyze") {
      return send(res, 200, await analyze(await readBody(req)));
    }

    if (req.method === "POST" && pathname === "/api/exit-plan") {
      const body = await readBody(req);
      return send(res, 200, buildExitPlan(body.holdings, body.targetUsd));
    }

    if (pathname.startsWith("/api/")) return send(res, 404, { error: "Unknown endpoint" });
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "Method not allowed" });
    return await serveStatic(res, pathname);
  } catch (err) {
    const status = err instanceof SyntaxError ? 400 : /valid|greater than zero|too large/i.test(err.message ?? "") ? 400 : 502;
    return send(res, status, { error: String(err.message ?? err) });
  }
}

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const state = { mode: "sample", result: null, selected: -1 };

const VIEWS = ["home", "analyze", "method"];
function currentView() {
  const hash = location.hash;
  if (hash.startsWith("#/analyze")) return "analyze";
  if (hash.startsWith("#/method")) return "method";
  return "home";
}
function applyRoute() {
  const active = currentView();
  VIEWS.forEach((view) => { $(`#view-${view}`).hidden = view !== active; });
  window.scrollTo({ top: 0, behavior: "instant" });
}

const usdFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function money(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  const n = Number(value);
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 100_000) return `$${(n / 1_000).toFixed(0)}k`;
  return usdFmt.format(n);
}
function pct(value) {
  return value == null || !Number.isFinite(Number(value)) ? "—" : `${Number(value).toFixed(2)}%`;
}
function shortMint(mint) {
  return mint ? `${mint.slice(0, 4)}…${mint.slice(-4)}` : "";
}

async function checkStatus() {
  try {
    const health = await (await fetch("/api/health")).json();
    const live = health.dataMode === "coingecko-analyst";
    $("#statusText").textContent = live ? "CoinGecko Analyst live" : "public data mode";
    $("#statusPill").classList.toggle("live", live);
    $("#statusPill").title = health.note ?? "";
    $("#gtCredit").hidden = live;
    $("#gtFooter").hidden = live;
  } catch {
    $("#statusText").textContent = "offline";
  }
}

function setError(message) {
  const box = $("#errorBox");
  box.hidden = !message;
  box.textContent = message ?? "";
}

function payloadForMode() {
  const base = { mode: state.mode, includeQuote: $("#includeQuote").checked };
  if (state.mode === "wallet") {
    base.address = $("#walletInput").value.trim();
    if (!base.address) throw new Error("Enter a Solana wallet address first, or connect Phantom.");
  }
  if (state.mode === "token") {
    base.mint = $("#mintInput").value.trim();
    base.amountUsd = Number($("#sizeInput").value);
    if (!base.mint) throw new Error("Enter a token mint first.");
  }
  return base;
}

async function runAnalysis(button) {
  let payload;
  try {
    payload = payloadForMode();
  } catch (err) {
    setError(err.message);
    return;
  }
  setError("");
  const original = button?.textContent;
  $$("[data-run]").forEach((b) => (b.disabled = true));
  if (button) button.textContent = "Analyzing live data…";

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
    if (!data.holdings?.length) throw new Error("No analyzable positions were found.");
    state.result = data;
    state.selected = -1;
    $("#planResult").hidden = true;
    render();
    $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    setError(err.message ?? "Analysis failed");
  } finally {
    $$("[data-run]").forEach((b) => (b.disabled = false));
    if (button && original) button.textContent = original;
  }
}

function render() {
  const { summary, holdings, notices, source, generatedAt } = state.result;
  $("#heroPaper").textContent = money(summary.paperUsd);
  $("#heroReal").textContent = money(summary.realizableUsd);
  $("#heroCost").textContent = `${pct(summary.exitCostPct)} lost to exit`;
  const ratio = summary.paperUsd > 0 ? Math.max(0, Math.min(1, summary.realizableUsd / summary.paperUsd)) : 0;
  $("#gaugeFill").style.width = summary.paperUsd > 0 ? `${ratio * 100}%` : "0%";
  $("#gaugeLoss").style.width = summary.paperUsd > 0 ? `${(1 - ratio) * 100}%` : "0%";
  $("#results").hidden = false;
  $("#metaLine").textContent =
    `${source.market}, ${source.balances}, ${new Date(generatedAt).toLocaleTimeString()}`;

  const cards = [
    ["Paper value", money(summary.paperUsd), "last-price mark-to-market", ""],
    ["Realizable", money(summary.realizableUsd), "modeled full exit", "accent"],
    ["Conservative", money(summary.conservativeUsd), "50% depth haircut", ""],
    ["Executable", money(summary.executableUsd), "live Jupiter route", ""],
    ["Exit cost", pct(summary.exitCostPct), money(summary.exitCostUsd) + " on paper value", "warn"],
    ["Liquid now", pct(summary.liquidNowShare), "of paper value exits within 2%", ""],
  ];
  $("#summaryCards").innerHTML = cards
    .map(([label, value, sub, cls]) =>
      `<div class="summary-card ${cls}"><span class="label">${esc(label)}</span><strong class="value">${esc(value)}</strong><div class="sub">${esc(sub)}</div></div>`,
    )
    .join("");

  const noticeBox = $("#notices");
  noticeBox.hidden = !notices?.length;
  if (notices?.length) {
    noticeBox.innerHTML = `<strong>Notes on this run</strong><ul>${notices.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`;
  }

  $("#holdingsBody").innerHTML = holdings
    .map((h, i) => {
      const bad = h.unanalyzable;
      const cost = h.discountPct ?? null;
      const flags = h.flags ?? [];
      return `<tr data-index="${i}" class="${i === state.selected ? "selected" : ""}">
        <td><div class="token-cell">
          ${h.image ? `<img src="${esc(h.image)}" alt="" loading="lazy" />` : ""}
          <div><div class="token-sym">${esc(h.symbol)}</div><div class="token-mint">${esc(shortMint(h.mint))}</div></div>
        </div></td>
        <td>${money(h.paperUsd)}</td>
        <td>${bad ? '<span class="muted">n/a</span>' : money(h.realizableUsd)}</td>
        <td class="${cost != null && cost < 2 ? "cost ok" : "cost"}">${bad ? "—" : pct(cost)}</td>
        <td>${h.tvlUsd ? money(h.tvlUsd) : "—"}</td>
        <td>${flags.length
          ? `<span class="flag-dots">${flags.map((f) => `<i class="flag-dot ${f.severity === "danger" ? "danger" : ""}"></i>`).join("")}</span>`
          : '<span class="muted">—</span>'}</td>
      </tr>`;
    })
    .join("");

  $$("#holdingsBody tr").forEach((row) =>
    row.addEventListener("click", () => {
      state.selected = Number(row.dataset.index);
      $$("#holdingsBody tr").forEach((r) => r.classList.toggle("selected", r === row));
      renderDetail();
      $("#detailCard").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }),
  );
  $("#detailCard").hidden = true;
}

function curveSvg(h) {
  const points = h.curve ?? [];
  if (!points.length) return "";
  const width = 460;
  const height = 180;
  const left = 38;
  const right = 12;
  const top = 12;
  const bottom = 28;
  const maxSize = Math.max(...points.map((p) => p.sizeUsd ?? 0), 1);
  const maxDisc = Math.max(
    10,
    ...points.flatMap((p) => [p.modelDiscountPct ?? 0, p.conservativeDiscountPct ?? 0]),
    h.executableDiscountPct ?? 0,
  );
  const x = (v) => left + (v / maxSize) * (width - left - right);
  const y = (v) => top + (1 - Math.min(v, maxDisc) / maxDisc) * (height - top - bottom);

  const grid = [0, 0.5, 1]
    .map((f) => {
      const gy = y(maxDisc * f);
      return `<line x1="${left}" y1="${gy}" x2="${width - right}" y2="${gy}" stroke="#c8d4d1" stroke-width="1"/>
        <text x="${left - 6}" y="${gy + 3}" text-anchor="end" fill="#4a5f5b" font-size="9" font-family="monospace">${Math.round(maxDisc * f)}%</text>`;
    })
    .join("");

  const line = (key, color, dash = "") => {
    const coords = points
      .filter((p) => p[key] != null)
      .map((p) => `${x(p.sizeUsd).toFixed(1)},${y(p[key]).toFixed(1)}`)
      .join(" ");
    if (!coords) return "";
    return `<polyline points="${coords}" fill="none" stroke="${color}" stroke-width="2" ${dash}/>`;
  };

  const exec =
    h.executableDiscountPct != null
      ? `<line x1="${left}" y1="${y(h.executableDiscountPct)}" x2="${width - right}" y2="${y(h.executableDiscountPct)}" stroke="#c4452c" stroke-width="1.5" stroke-dasharray="5 4"/>
         <text x="${width - right}" y="${y(h.executableDiscountPct) - 4}" text-anchor="end" fill="#c4452c" font-size="9" font-family="monospace">exec ${h.executableDiscountPct.toFixed(1)}%</text>`
      : "";

  const xLabels = [0, maxSize / 2, maxSize]
    .map((v) => `<text x="${x(v)}" y="${height - 8}" text-anchor="middle" fill="#4a5f5b" font-size="9" font-family="monospace">${money(v)}</text>`)
    .join("");

  return `<div class="chart-wrap">
    <div class="chart-title">Exit cost vs. position size</div>
    <svg class="chart" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Exit cost curve">
      ${grid}${xLabels}
      ${line("conservativeDiscountPct", "#a8791f")}
      ${line("modelDiscountPct", "#0e7a46")}
      ${exec}
    </svg>
    <div class="legend"><span><i style="background:#0e7a46"></i>model</span><span><i style="background:#a8791f"></i>conservative</span><span><i style="background:#c4452c"></i>executable</span></div>
  </div>`;
}

function renderDetail() {
  const h = state.result?.holdings?.[state.selected];
  const target = $("#detailCard");
  if (!h) return;
  target.hidden = false;

  const closeButton = '<button class="close-detail" type="button" aria-label="Close position details">Close details</button>';
  if (h.unanalyzable) {
    target.innerHTML = `<div class="detail-top"><div><h3>${esc(h.symbol)}</h3>
        <div class="detail-sub">${esc(shortMint(h.mint))}</div></div>${closeButton}</div>
      <p class="error">${esc(h.error ?? "No data")}</p>
      <a class="detail-sub" href="${esc(h.explorerUrl)}" target="_blank" rel="noopener">View on Solana Explorer</a>`;
  } else {
    const flags = h.flags ?? [];
    const sec = h.security ?? {};
    const pools = h.pools ?? [];
    target.innerHTML = `
      <div class="detail-top">
        <div style="display:flex;align-items:center;gap:12px">
          ${h.image ? `<img src="${esc(h.image)}" alt="" loading="lazy" />` : ""}
          <div><h3>${esc(h.symbol)}</h3>
            <div class="detail-sub">${esc(shortMint(h.mint))}, <a href="${esc(h.explorerUrl)}" target="_blank" rel="noopener">Explorer</a></div>
          </div>
        </div>
        ${closeButton}
      </div>
      <div class="detail-grid">
        <div>${curveSvg(h)}
          <div class="mini-grid">
            <div class="mini"><span>Paper</span><strong>${money(h.paperUsd)}</strong></div>
            <div class="mini"><span>Realizable</span><strong class="green">${money(h.realizableUsd)}</strong></div>
            <div class="mini"><span>Model exit cost</span><strong class="red">${pct(h.discountPct)}</strong></div>
            <div class="mini"><span>Conservative</span><strong>${pct(h.conservativeDiscountPct)}</strong></div>
          </div>
          <div class="flags">
            ${flags.length ? flags.map((f) => `<span class="flag ${f.severity === "danger" ? "danger" : ""}">${esc(f.label)}</span>`).join("") : '<span class="flag">No flags</span>'}
          </div>
        </div>
        <div>
          <p class="chart-title">Token security, CoinGecko</p>
          <div class="mini-grid">
            <div class="mini"><span>Holders</span><strong>${sec.holders ? sec.holders.toLocaleString() : "—"}</strong></div>
            <div class="mini"><span>Top 10</span><strong>${pct(sec.top10Pct)}</strong></div>
            <div class="mini"><span>GT score</span><strong>${sec.gtScore ?? "—"}</strong></div>
            <div class="mini"><span>Mint / freeze</span><strong>${esc(sec.mintAuthority ?? "—")}, ${esc(sec.freezeAuthority ?? "—")}</strong></div>
          </div>
          <p class="chart-title">Deepest pools</p>
          <div class="pool-list">
            ${pools.length ? pools.slice(0, 5).map((p) => `<div class="pool-row"><span class="pool-name">${esc(p.name)}, ${esc(p.dex)}</span><span class="pool-val">${money(p.reserveUsd)}</span></div>`).join("") : '<div class="pool-row muted">No pools indexed</div>'}
          </div>
        </div>
      </div>
      <div class="quote-line">
        <strong>Executable quote:</strong> ${h.executableUsd != null ? `${money(h.executableUsd)} (${pct(h.executableDiscountPct)} cost, ${pct(h.executableImpactPct)} impact)` : esc(h.quoteError ?? "unavailable")}
        ${h.route?.length ? `<br /><span>Route: ${esc(h.route.join(" to "))}</span>` : ""}
      </div>`;
  }
  $(".close-detail", target).addEventListener("click", () => {
    target.hidden = true;
    $$("#holdingsBody tr").forEach((r) => r.classList.remove("selected"));
  });
}

function renderPlan(plan) {
  const box = $("#planResult");
  box.hidden = false;
  const shortfall = plan.shortfallUsd
    ? `<strong class="red">${money(plan.shortfallUsd)} short</strong> of the target`
    : "target fully covered";
  box.innerHTML = `
    <h3>Raise ${money(plan.targetUsd)} — sell ${money(plan.paperSoldUsd)} of paper value, receive ${money(plan.realizedUsd)}</h3>
    <p class="plan-note">Cheapest positions first. Exit cost ${pct(plan.costPct)} (${money(plan.costUsd)}); ${esc(shortfall)}. Interpolated from the exit curves above, not an executable trade.</p>
    <div class="plan-stats">
      <div><span>Receive</span><strong class="green">${money(plan.realizedUsd)}</strong></div>
      <div><span>Exit cost</span><strong class="red">${pct(plan.costPct)}</strong></div>
      <div><span>Shortfall</span><strong>${money(plan.shortfallUsd)}</strong></div>
      <div><span>Capacity</span><strong>${money(plan.capacityUsd)}</strong></div>
    </div>
    ${plan.steps.length
      ? plan.steps
          .map(
            (s) => `<div class="plan-step">
              <span class="step-name">${esc(s.symbol)}</span>
              <span class="step-detail">sell ${money(s.sellUsd)} (${s.fractionOfPosition.toFixed(0)}% of bag) → ${money(s.realizedUsd)} · ${pct(s.costPct)} cost</span>
            </div>`,
          )
          .join("")
      : '<div class="plan-step muted">No holdings available to sell.</div>'}`;
}

async function buildPlan() {
  const box = $("#planResult");
  if (!state.result) {
    box.hidden = false;
    box.innerHTML = '<p class="error">Run an analysis first.</p>';
    return;
  }
  const targetUsd = Number($("#targetInput").value);
  if (!Number.isFinite(targetUsd) || targetUsd <= 0) {
    box.hidden = false;
    box.innerHTML = '<p class="error">Enter a target amount in USD greater than zero.</p>';
    return;
  }
  try {
    const res = await fetch("/api/exit-plan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ holdings: state.result.holdings, targetUsd }),
    });
    const plan = await res.json();
    if (!res.ok) throw new Error(plan.error ?? "Could not build plan");
    renderPlan(plan);
  } catch (err) {
    box.hidden = false;
    box.innerHTML = `<p class="error">${esc(err.message ?? err)}</p>`;
  }
}

function shareCard() {
  const r = state.result;
  if (!r) return;
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#080d0c";
  ctx.fillRect(0, 0, 1200, 630);
  ctx.strokeStyle = "#1a2722";
  ctx.lineWidth = 1;
  for (let x = 0; x < 1200; x += 60) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 630); ctx.stroke();
  }
  for (let y = 0; y < 630; y += 60) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1200, y); ctx.stroke();
  }
  ctx.fillStyle = "#4bcc00";
  ctx.fillRect(0, 0, 1200, 8);
  ctx.font = "600 26px monospace";
  ctx.fillStyle = "#4bcc00";
  ctx.fillText("EXIT LIQUIDITY X-RAY", 72, 100);
  ctx.font = "30px sans-serif";
  ctx.fillStyle = "#93a79c";
  ctx.fillText("My Solana portfolio on paper:", 72, 190);
  ctx.font = "600 72px monospace";
  ctx.fillStyle = "#e8f0ea";
  ctx.fillText(money(r.summary.paperUsd), 70, 270);
  ctx.font = "30px sans-serif";
  ctx.fillStyle = "#93a79c";
  ctx.fillText("What I would actually get if I sold today:", 72, 350);
  ctx.font = "600 92px monospace";
  ctx.fillStyle = "#a8f07a";
  ctx.fillText(money(r.summary.realizableUsd), 70, 450);
  ctx.font = "600 38px monospace";
  ctx.fillStyle = "#ff6b57";
  ctx.fillText(`${pct(r.summary.exitCostPct)} exit cost`, 72, 525);
  ctx.font = "20px monospace";
  ctx.fillStyle = "#698077";
  ctx.fillText("Powered by CoinGecko · quotes by Jupiter · Long Tail 2026", 72, 585);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "exit-liquidity-xray.png";
    a.click();
    URL.revokeObjectURL(url);
  });
}

// Wire up
$$(".tab").forEach((tab) =>
  tab.addEventListener("click", () => {
    state.mode = tab.dataset.mode;
    $$(".tab").forEach((t) => {
      t.classList.toggle("active", t === tab);
      t.setAttribute("aria-selected", String(t === tab));
    });
    $$(".panel").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === state.mode));
    setError("");
  }),
);
$$("[data-run]").forEach((button) => button.addEventListener("click", () => runAnalysis(button)));
$("#shareBtn").addEventListener("click", shareCard);
$("#planBtn").addEventListener("click", buildPlan);
$("#connectBtn").addEventListener("click", async () => {
  const solana = window.solana;
  if (!solana?.connect) {
    setError("Phantom was not detected. Install Phantom or paste a wallet address instead.");
    return;
  }
  try {
    const resp = await solana.connect();
    $("#walletInput").value = resp.publicKey.toString();
    setError("");
    state.mode = "wallet";
    $$(".tab").forEach((t) => {
      const active = t.dataset.mode === "wallet";
      t.classList.toggle("active", active);
      t.setAttribute("aria-selected", String(active));
    });
    $$(".panel").forEach((p) => p.classList.toggle("active", p.dataset.panel === "wallet"));
    await runAnalysis($("[data-panel=wallet] [data-run]"));
  } catch (err) {
    setError(`Wallet connection failed: ${err.message ?? err}`);
  }
});

window.addEventListener("hashchange", applyRoute);
applyRoute();
checkStatus();

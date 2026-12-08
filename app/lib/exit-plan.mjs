/**
 * Capital-raising exit plan.
 *
 * Given a set of already-analyzed holdings (each with an exit curve), find the
 * cheapest way to raise a target amount of USD: sell chunks from whichever
 * position currently offers the best marginal realized USD per dollar sold.
 *
 * This is a decision layer on top of the exit model. The interpolation uses
 * the same curve the UI charts, so the plan and the chart cannot disagree.
 */
function curvePoints(holding) {
  const paper = Number(holding.paperUsd) || 0;
  if (paper <= 0) return null;
  const raw = (holding.curve ?? [])
    .map((p) => ({ size: Number(p.sizeUsd), out: Number(p.modelUsd) }))
    .filter((p) => Number.isFinite(p.size) && Number.isFinite(p.out) && p.size > 0)
    .sort((a, b) => a.size - b.size);
  if (!raw.length) {
    const out = Number(holding.realizableUsd);
    if (!Number.isFinite(out)) return null;
    return [{ size: 0, out: 0 }, { size: paper, out }];
  }
  const points = [{ size: 0, out: 0 }, ...raw];
  const last = points.at(-1);
  if (last.size < paper) {
    points.push({ size: paper, out: Number(holding.realizableUsd) || last.out });
  } else {
    last.size = paper;
    last.out = Number(holding.realizableUsd) || last.out;
  }
  return points;
}

function realizedAt(points, size) {
  if (size <= 0) return 0;
  for (let i = 1; i < points.length; i += 1) {
    if (size <= points[i].size) {
      const a = points[i - 1];
      const b = points[i];
      const span = b.size - a.size;
      if (span <= 0) return b.out;
      return a.out + ((size - a.size) / span) * (b.out - a.out);
    }
  }
  const last = points.at(-1);
  const prev = points.at(-2) ?? { size: 0, out: 0 };
  const slope = last.size > prev.size ? (last.out - prev.out) / (last.size - prev.size) : 1;
  return last.out + (size - last.size) * slope;
}

export function buildExitPlan(holdings, targetUsd) {
  const target = Number(targetUsd);
  if (!Number.isFinite(target) || target <= 0) throw new Error("Target amount in USD must be greater than zero.");

  const state = (holdings ?? [])
    .map((h) => ({ h, points: curvePoints(h), paper: Number(h.paperUsd) || 0, sold: 0, realized: 0 }))
    .filter((s) => s.points && s.paper > 0)
    .map((s) => ({ ...s, remaining: s.paper }));

  const totalPaper = state.reduce((sum, s) => sum + s.paper, 0);
  const chunks = Math.min(400, Math.max(50, Math.ceil(target / 1_000)));
  const chunk = target / chunks;
  let raised = 0;

  for (let i = 0; i < chunks; i += 1) {
    let best = null;
    let bestMarginal = -Infinity;
    for (const s of state) {
      if (s.remaining <= 0) continue;
      const size = Math.min(chunk, s.remaining);
      const marginal = realizedAt(s.points, s.sold + size) - realizedAt(s.points, s.sold);
      if (marginal > bestMarginal) {
        bestMarginal = marginal;
        best = { s, size };
      }
    }
    if (!best || bestMarginal <= 0) break;
    best.s.sold += best.size;
    best.s.remaining -= best.size;
    best.s.realized += bestMarginal;
    raised += best.size;
    if (raised >= target - 1e-6) break;
  }

  const steps = state
    .filter((s) => s.sold > 0)
    .map((s) => ({
      symbol: s.h.symbol ?? "?",
      mint: s.h.mint ?? null,
      sellUsd: Math.round(s.sold),
      realizedUsd: Math.round(s.realized),
      costUsd: Math.round(s.sold - s.realized),
      costPct: s.sold > 0 ? +(((s.sold - s.realized) / s.sold) * 100).toFixed(2) : 0,
      fractionOfPosition: +((s.sold / s.paper) * 100).toFixed(2),
    }))
    .sort((a, b) => b.sellUsd - a.sellUsd);

  const realized = steps.reduce((sum, s) => sum + s.realizedUsd, 0);
  return {
    targetUsd: Math.round(target),
    raisedUsd: Math.round(raised),
    shortfallUsd: Math.max(0, Math.round(target - raised)),
    paperSoldUsd: Math.round(raised),
    realizedUsd: realized,
    costUsd: Math.round(raised - realized),
    costPct: raised > 0 ? +(((raised - realized) / raised) * 100).toFixed(2) : 0,
    capacityUsd: Math.round(totalPaper),
    steps,
    disclaimer: "Interpolated from the displayed exit curves. Estimates, not an executable trade.",
  };
}

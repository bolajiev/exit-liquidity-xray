import test from "node:test";
import assert from "node:assert/strict";
import { buildExitPlan } from "../lib/exit-plan.mjs";

const curve = (paper, costAtFull) => [
  { sizeUsd: paper * 0.1, modelUsd: paper * 0.1 * (1 - costAtFull * 0.4) },
  { sizeUsd: paper * 0.5, modelUsd: paper * 0.5 * (1 - costAtFull * 0.7) },
  { sizeUsd: paper, modelUsd: paper * (1 - costAtFull) },
];

const holdings = [
  { symbol: "SOL", mint: "sol", paperUsd: 100_000, realizableUsd: 99_500, curve: curve(100_000, 0.005) },
  { symbol: "THIN", mint: "thin", paperUsd: 50_000, realizableUsd: 30_000, curve: curve(50_000, 0.4) },
];

test("exit plan sells the cheapest position first", () => {
  const plan = buildExitPlan(holdings, 20_000);
  assert.equal(plan.shortfallUsd, 0);
  assert.equal(plan.raisedUsd, 20_000);
  assert.equal(plan.steps[0].symbol, "SOL");
  assert.ok(plan.costPct < 1);
  assert.ok(plan.realizedUsd > 19_000);
});

test("exit plan reports shortfall beyond capacity", () => {
  const plan = buildExitPlan(holdings, 200_000);
  assert.equal(plan.capacityUsd, 150_000);
  assert.equal(plan.raisedUsd, 150_000);
  assert.equal(plan.shortfallUsd, 50_000);
  assert.equal(plan.steps.length, 2);
});

test("exit plan never sells more than a position holds", () => {
  const plan = buildExitPlan(holdings, 140_000);
  for (const step of plan.steps) assert.ok(step.fractionOfPosition <= 100.01);
  assert.equal(Math.round(plan.steps.reduce((s, x) => s + x.sellUsd, 0)), plan.raisedUsd);
});

test("invalid targets are rejected", () => {
  assert.throws(() => buildExitPlan(holdings, 0), /greater than zero/);
  assert.throws(() => buildExitPlan(holdings, -5), /greater than zero/);
  assert.throws(() => buildExitPlan(holdings, "abc"), /greater than zero/);
});

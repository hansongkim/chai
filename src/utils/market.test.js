import assert from "node:assert/strict";
import test from "node:test";
import { MARKET_HISTORY_END } from "./market.js";
import { getMarketAnalysis, getPlatformQuotes } from "./market.js";
import { MARKET_PLATFORMS, VEHICLES } from "../data/vehicles.js";

const vehicle = VEHICLES.find(({ id }) => id === "abangte");
const baseConditions = {
  modelYear: 2021,
  mileageKm: 50_000,
  trimId: "comfort",
  periodMonths: 36,
  ownershipYears: 3,
};

test("returns comparable synthetic quotes for the three marketplaces", () => {
  const quotes = getPlatformQuotes(vehicle, baseConditions);

  assert.deepEqual(
    quotes.map(({ platformName }) => platformName),
    ["엔카", "K Car", "KB차차차"],
  );
  for (const quote of quotes) {
    assert.ok(quote.listingCount > 0);
    assert.ok(quote.lowestPriceKrw <= quote.medianPriceKrw);
    assert.ok(quote.medianPriceKrw <= quote.highestPriceKrw);
  }
});

test("updates listing counts and asking prices when year and mileage change", () => {
  const original = getPlatformQuotes(vehicle, baseConditions);
  const changed = getPlatformQuotes(vehicle, {
    ...baseConditions,
    modelYear: 2022,
    mileageKm: 60_000,
  });

  assert.notDeepEqual(
    changed.map(({ listingCount }) => listingCount),
    original.map(({ listingCount }) => listingCount),
  );
  assert.notDeepEqual(
    changed.map(({ medianPriceKrw }) => medianPriceKrw),
    original.map(({ medianPriceKrw }) => medianPriceKrw),
  );
});

test("orders history oldest-first, declines overall to the current quote, and extends the forecast", () => {
  const analysis = getMarketAnalysis(vehicle, baseConditions);
  const repeated = getMarketAnalysis(vehicle, baseConditions);

  assert.equal(analysis.history.length, 36);
  assert.equal(analysis.history[0].month, "2024-01");
  assert.equal(analysis.history.at(-1).month, MARKET_HISTORY_END);
  assert.equal(analysis.history.at(-1).priceKrw, analysis.currentPriceKrw);
  assert.ok(
    analysis.history[0].priceKrw > analysis.history.at(-1).priceKrw,
  );
  assert.ok(analysis.changePercent < 0);
  assert.deepEqual(analysis, repeated);
  assert.ok(analysis.highestPriceKrw >= analysis.currentPriceKrw);
  assert.ok(analysis.lowestPriceKrw <= analysis.currentPriceKrw);
  assert.ok(analysis.futureValue.priceKrw < analysis.currentPriceKrw);

  const monthIndices = analysis.history.map(({ month }) => {
    const [year, monthNumber] = month.split("-").map(Number);
    return year * 12 + monthNumber;
  });
  assert.ok(
    monthIndices.slice(1).every((month, index) => month === monthIndices[index] + 1),
  );
});

test("supports a selectable 6-month history period", () => {
  const analysis = getMarketAnalysis(vehicle, {
    ...baseConditions,
    periodMonths: 6,
  });

  assert.equal(analysis.history.length, 6);
  assert.equal(analysis.history[0].month, "2026-07");
  assert.equal(analysis.history.at(-1).month, MARKET_HISTORY_END);
  assert.equal(analysis.history.at(-1).priceKrw, analysis.currentPriceKrw);
});

test("provides complete market and specification data for every vehicle", () => {
  for (const candidate of VEHICLES) {
    const analysis = getMarketAnalysis(candidate, {
      modelYear: candidate.marketData.referenceYear,
      mileageKm: candidate.marketData.referenceMileageKm,
      trimId: candidate.defaultTrimId,
      periodMonths: 36,
      ownershipYears: 3,
    });

    assert.ok(candidate.newCarPriceKrw > 0);
    assert.ok(candidate.specifications.engine);
    assert.ok(candidate.pros.length > 0);
    assert.ok(candidate.cons.length > 0);
    assert.ok(candidate.recommendedYearReason);
    assert.ok(candidate.recommendedMileageReason);
    assert.deepEqual(
      analysis.platformQuotes.map(({ platformId }) => platformId).sort(),
      MARKET_PLATFORMS.map(({ id }) => id).sort(),
    );
    const historyPrices = analysis.history.map(({ priceKrw }) => priceKrw);
    const monthlyChanges = historyPrices.slice(1).map((price, index) => {
      const previousPrice = historyPrices[index];
      return (price - previousPrice) / previousPrice;
    });

    assert.ok(historyPrices[0] > analysis.currentPriceKrw);
    assert.equal(historyPrices.at(-1), analysis.currentPriceKrw);
    assert.ok(monthlyChanges.some((change) => change > 0));
    assert.ok(monthlyChanges.some((change) => change < 0));
    assert.ok(
      monthlyChanges.every((change) => Math.abs(change) < 0.03),
    );
    assert.ok(analysis.futureValue.priceKrw < analysis.currentPriceKrw);
  }
});

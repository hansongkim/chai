import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_DATA_NOTICE, VEHICLES } from "../data/vehicles.js";
import {
  calculateTotalCost,
  getRecommendations,
  rankVehicles,
} from "./recommendations.js";

const profiles = [
  {
    name: "도심 출퇴근·비용 우선",
    budgetKrw: 14_000_000,
    purpose: "commute",
    priority: "lowCost",
    annualMileageKm: 8_000,
    ownershipYears: 3,
  },
  {
    name: "가족 이동·공간 우선",
    budgetKrw: 23_000_000,
    purpose: "family",
    priority: "space",
    annualMileageKm: 18_000,
    ownershipYears: 5,
  },
];

for (const profile of profiles) {
  test(`returns three distinct recommendations for ${profile.name}`, () => {
    const recommendations = getRecommendations(profile);
    assert.equal(recommendations.length, 3);
    assert.equal(new Set(recommendations.map(({ id }) => id)).size, 3);

    for (const recommendation of recommendations) {
      assert.match(recommendation.image, new RegExp(`^${recommendation.id}\\.webp$`));
      assert.equal(recommendation.reasons.length, 3);
      assert.ok(recommendation.recommendedYearRange.min);
      assert.ok(recommendation.recommendedMileageKm.max);
      assert.ok(recommendation.estimatedTotalCost.totalCostKrw > 0);
    }
  });
}

test("labels every vehicle and maintenance case as fictional demo data", () => {
  assert.match(DEMO_DATA_NOTICE, /가상 데이터/);
  assert.deepEqual(
    VEHICLES.map(({ id, name, image }) => [id, name, image]),
    [
      ["abangte", "아방이", "abangte.webp"],
      ["solmaru", "셀토리", "solmaru.webp"],
      ["tori", "미니쿠파", "tori.webp"],
      ["boreum", "그란지어", "boreum.webp"],
      ["naru", "볼볼 V60", "naru.webp"],
      ["moru", "맥모닝", "moru.webp"],
    ],
  );
  assert.ok(
    VEHICLES.every(({ maintenanceCases }) => maintenanceCases.length === 1),
  );
  assert.ok(
    VEHICLES.every((vehicle) =>
      vehicle.maintenanceCases.every(
        ({ modelYear, mileageRangeKm, repairCostKrw, sellerQuestion }) =>
          modelYear &&
          mileageRangeKm.min > 0 &&
          mileageRangeKm.max > mileageRangeKm.min &&
          repairCostKrw > 0 &&
          sellerQuestion.length > 0,
      ),
    ),
  );
});

test("total cost reflects mileage and ownership duration", () => {
  const vehicle = VEHICLES.find(({ id }) => id === "abangte");
  const baseline = {
    annualMileageKm: 10_000,
    ownershipYears: 3,
  };
  const moreMileage = calculateTotalCost(vehicle, {
    ...baseline,
    annualMileageKm: 20_000,
  });
  const longerOwnership = calculateTotalCost(vehicle, {
    ...baseline,
    ownershipYears: 5,
  });
  const recommendationProfile = {
    annualMileageKm: profiles[0].annualMileageKm,
    ownershipYears: profiles[0].ownershipYears,
  };

  assert.ok(moreMileage.fuelCostKrw > calculateTotalCost(vehicle, baseline).fuelCostKrw);
  assert.ok(
    longerOwnership.totalCostKrw >
      calculateTotalCost(vehicle, recommendationProfile).totalCostKrw,
  );
  assert.ok(longerOwnership.expectedResalePriceKrw < moreMileage.expectedResalePriceKrw);
});

test("total cost subtracts resale value once and adds holding costs once", () => {
  const vehicle = VEHICLES.find(({ id }) => id === "abangte");
  const cost = calculateTotalCost(vehicle, {
    annualMileageKm: 12_000,
    ownershipYears: 4,
  });

  assert.equal(
    cost.holdingCostKrw,
    cost.fuelCostKrw + cost.maintenanceCostKrw + cost.ownershipCostKrw,
  );
  assert.equal(
    cost.totalCostKrw,
    cost.purchasePriceKrw - cost.expectedResalePriceKrw + cost.holdingCostKrw,
  );
});

test("rejects incomplete or unsupported profiles", () => {
  assert.throws(() => rankVehicles({}), /budgetKrw/);
  assert.throws(
    () => getRecommendations({ ...profiles[0], purpose: "unknown" }),
    /Unsupported purpose/,
  );
});

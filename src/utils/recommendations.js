import { PRIORITIES, PURPOSES, VEHICLES } from "../data/vehicles.js";

const FUEL_PRICE_KRW_PER_LITER = 1_700;
const REFERENCE_ANNUAL_MILEAGE_KM = 15_000;
const RESALE_ADJUSTMENT_PER_EXTRA_KM = 0.0000015;

function assertPositiveNumber(value, name, { allowZero = false } = {}) {
  if (
    !Number.isFinite(value) ||
    (allowZero ? value < 0 : value <= 0)
  ) {
    throw new TypeError(`${name} must be a ${allowZero ? "non-negative" : "positive"} number`);
  }
}

function validateCostProfile(profile) {
  if (!profile || typeof profile !== "object") {
    throw new TypeError("A buyer profile with mileage and ownership duration is required");
  }

  const { annualMileageKm, ownershipYears } = profile;
  assertPositiveNumber(annualMileageKm, "annualMileageKm", {
    allowZero: true,
  });
  assertPositiveNumber(ownershipYears, "ownershipYears");
}

function validateProfile(profile) {
  if (!profile || typeof profile !== "object") {
    throw new TypeError("A buyer profile is required");
  }

  const { budgetKrw, purpose, priority } = profile;
  assertPositiveNumber(budgetKrw, "budgetKrw");

  if (!PURPOSES.some(({ id }) => id === purpose)) {
    throw new TypeError(`Unsupported purpose: ${purpose}`);
  }
  if (!PRIORITIES.some(({ id }) => id === priority)) {
    throw new TypeError(`Unsupported priority: ${priority}`);
  }
  validateCostProfile(profile);
}

function roundToTenThousand(value) {
  return Math.round(value / 10_000) * 10_000;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function calculateTotalCost(vehicle, profile) {
  validateCostProfile(profile);
  if (!vehicle || typeof vehicle !== "object") {
    throw new TypeError("A vehicle is required");
  }

  const { annualMileageKm, ownershipYears } = profile;
  const purchasePriceKrw = roundToTenThousand(
    (vehicle.priceRangeKrw.min + vehicle.priceRangeKrw.max) / 2,
  );
  const baseResalePriceKrw =
    purchasePriceKrw *
    Math.pow(vehicle.annualDepreciationRate, ownershipYears);
  const mileageAdjustment = clamp(
    1 -
      (annualMileageKm - REFERENCE_ANNUAL_MILEAGE_KM) *
        ownershipYears *
        RESALE_ADJUSTMENT_PER_EXTRA_KM,
    0.75,
    1.08,
  );
  const expectedResalePriceKrw = roundToTenThousand(
    baseResalePriceKrw * mileageAdjustment,
  );
  const fuelCostKrw = roundToTenThousand(
    (annualMileageKm * ownershipYears * FUEL_PRICE_KRW_PER_LITER) /
      vehicle.fuelEfficiencyKmPerLiter,
  );
  const maintenanceCostKrw = roundToTenThousand(
    vehicle.annualMaintenanceCostKrw * ownershipYears,
  );
  const ownershipCostKrw = roundToTenThousand(
    vehicle.annualOwnershipCostKrw * ownershipYears,
  );
  const holdingCostKrw =
    fuelCostKrw + maintenanceCostKrw + ownershipCostKrw;

  return {
    purchasePriceKrw,
    expectedResalePriceKrw,
    fuelCostKrw,
    maintenanceCostKrw,
    ownershipCostKrw,
    holdingCostKrw,
    totalCostKrw:
      purchasePriceKrw - expectedResalePriceKrw + holdingCostKrw,
  };
}

function getBudgetReason(vehicle, budgetKrw) {
  const { min, max } = vehicle.priceRangeKrw;
  if (budgetKrw >= max) {
    return "예상 가격대 전체가 설정 예산 안에 있어요.";
  }
  if (budgetKrw >= min) {
    return "매물 가격에 따라 설정 예산 안에서 찾을 수 있어요.";
  }
  return "추천 가격대가 예산보다 높아 예산을 조정하거나 매물을 더 살펴봐야 해요.";
}

function getBudgetScore(vehicle, budgetKrw) {
  if (budgetKrw >= vehicle.priceRangeKrw.max) return 30;
  if (budgetKrw >= vehicle.priceRangeKrw.min) return 15;
  return -30;
}

export function rankVehicles(profile, vehicles = VEHICLES) {
  validateProfile(profile);
  if (!Array.isArray(vehicles)) {
    throw new TypeError("vehicles must be an array");
  }

  const uniqueVehicles = [...new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])).values()];
  const scoredVehicles = uniqueVehicles.map((vehicle) => ({
    vehicle,
    estimatedTotalCost: calculateTotalCost(vehicle, profile),
  }));
  const totalCosts = scoredVehicles.map(
    ({ estimatedTotalCost }) => estimatedTotalCost.totalCostKrw,
  );
  const minTotalCost = Math.min(...totalCosts);
  const maxTotalCost = Math.max(...totalCosts);

  return scoredVehicles
    .map(({ vehicle, estimatedTotalCost }) => {
      const priorityScore =
        profile.priority === "lowCost"
          ? maxTotalCost === minTotalCost
            ? 5
            : 1 +
              ((maxTotalCost - estimatedTotalCost.totalCostKrw) /
                (maxTotalCost - minTotalCost)) *
                4
          : vehicle.priorityScores[profile.priority];
      const score =
        getBudgetScore(vehicle, profile.budgetKrw) +
        vehicle.purposeScores[profile.purpose] * 8 +
        priorityScore * 9;
      const priorityReason =
        profile.priority === "lowCost"
          ? estimatedTotalCost.totalCostKrw === minTotalCost
            ? "예상 보유 총비용이 후보 중 가장 낮아요."
            : "예상 보유 총비용을 우선순위에 반영했어요."
          : vehicle.priorityReasons[profile.priority];

      return {
        ...vehicle,
        recommendationScore: Math.round(score * 100) / 100,
        reasons: [
          getBudgetReason(vehicle, profile.budgetKrw),
          vehicle.purposeReasons[profile.purpose],
          priorityReason,
        ],
        estimatedTotalCost,
      };
    })
    .sort(
      (a, b) =>
        b.recommendationScore - a.recommendationScore ||
        a.estimatedTotalCost.totalCostKrw -
          b.estimatedTotalCost.totalCostKrw ||
        a.id.localeCompare(b.id),
    );
}

export function getRecommendations(profile, vehicles = VEHICLES) {
  return rankVehicles(profile, vehicles).slice(0, 3);
}

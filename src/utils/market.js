import { MARKET_PLATFORMS } from "../data/vehicles.js";

export const MARKET_PERIODS = [
  { months: 6, label: "6개월" },
  { months: 12, label: "1년" },
  { months: 24, label: "2년" },
  { months: 36, label: "3년" },
];

export const MARKET_HISTORY_END = "2026-12";

const HISTORY_MONTHS = 36;
const MIN_LISTINGS = 1;
const MAX_LISTINGS = 100;
const MIN_PRICE_KRW = 1_000_000;

function roundToTenThousand(value) {
  return Math.round(value / 10_000) * 10_000;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? roundToTenThousand((sorted[middle - 1] + sorted[middle]) / 2)
    : sorted[middle];
}

function validateMarketConditions(vehicle, conditions) {
  if (!vehicle?.marketData || !conditions || typeof conditions !== "object") {
    throw new TypeError("A vehicle and market conditions are required");
  }
  if (!Number.isInteger(conditions.modelYear) || conditions.modelYear < 2000) {
    throw new TypeError("modelYear must be an integer from 2000 onward");
  }
  if (!Number.isFinite(conditions.mileageKm) || conditions.mileageKm < 0) {
    throw new TypeError("mileageKm must be a non-negative number");
  }
  if (!Number.isFinite(conditions.ownershipYears) || conditions.ownershipYears <= 0) {
    throw new TypeError("ownershipYears must be a positive number");
  }

  const trim = vehicle.trims.find(({ id }) => id === conditions.trimId);
  if (!trim) {
    throw new TypeError(`Unsupported trim: ${conditions.trimId}`);
  }
  if (!MARKET_PERIODS.some(({ months }) => months === conditions.periodMonths)) {
    throw new TypeError(`Unsupported history period: ${conditions.periodMonths}`);
  }

  return trim;
}

function getConditionPrice(vehicle, conditions, trim) {
  const { marketData, annualDepreciationRate } = vehicle;
  const yearMultiplier = Math.pow(
    annualDepreciationRate,
    marketData.referenceYear - conditions.modelYear,
  );
  const mileageAdjustment =
    ((conditions.mileageKm - marketData.referenceMileageKm) / 10_000) *
    marketData.mileagePriceAdjustmentPer10kKrw;

  return Math.max(
    MIN_PRICE_KRW,
    roundToTenThousand(
      marketData.referencePriceKrw * yearMultiplier -
        mileageAdjustment +
        trim.priceAdjustmentKrw,
    ),
  );
}

export function getPlatformQuotes(vehicle, conditions) {
  const trim = validateMarketConditions(vehicle, conditions);
  const conditionPrice = getConditionPrice(vehicle, conditions, trim);
  const { marketData } = vehicle;

  return marketData.platforms.map((platformData) => {
    const platform = MARKET_PLATFORMS.find(
      ({ id }) => id === platformData.id,
    );
    if (!platform) {
      throw new Error(`Unknown market platform: ${platformData.id}`);
    }

    const yearDifference = conditions.modelYear - marketData.referenceYear;
    const mileageDifference =
      (conditions.mileageKm - marketData.referenceMileageKm) / 10_000;
    const listingCount = Math.min(
      MAX_LISTINGS,
      Math.max(
        MIN_LISTINGS,
        Math.round(
          platformData.baseListings +
            yearDifference * 2 +
            mileageDifference +
            trim.inventoryAdjustment,
        ),
      ),
    );
    const platformMedian = Math.max(
      MIN_PRICE_KRW,
      roundToTenThousand(conditionPrice + platformData.priceOffsetKrw),
    );
    const offers = Array.from({ length: listingCount }, (_, index) => {
      const distribution =
        listingCount === 1 ? 0 : (index / (listingCount - 1)) * 2 - 1;
      return Math.max(
        MIN_PRICE_KRW,
        roundToTenThousand(
          platformMedian + distribution * platformData.spreadKrw,
        ),
      );
    }).sort((a, b) => a - b);

    return {
      platformId: platform.id,
      platformName: platform.name,
      listingCount,
      lowestPriceKrw: offers[0],
      medianPriceKrw: median(offers),
      highestPriceKrw: offers[offers.length - 1],
    };
  });
}

function formatMonth(monthIndex) {
  const year = Math.floor(monthIndex / 12);
  const month = (monthIndex % 12) + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

function getHistoricalPrices(vehicle, currentPriceKrw) {
  const seed = vehicle.marketData.historySeed;
  const rawFactors = Array.from({ length: HISTORY_MONTHS }, (_, index) => {
    const progress = index / (HISTORY_MONTHS - 1);
    const seasonal =
      Math.sin(((index + seed) * Math.PI) / 6) * 0.012;
    const cycle =
      Math.cos(((index + seed) * Math.PI * 2) / 17) * 0.018;
    return 1.1 - progress * 0.1 + seasonal + cycle;
  });
  const finalFactor = rawFactors[rawFactors.length - 1];
  const endMonthIndex = 2026 * 12 + 11;
  const firstMonthIndex = endMonthIndex - (HISTORY_MONTHS - 1);

  return rawFactors.map((factor, index) => ({
    month: formatMonth(firstMonthIndex + index),
    priceKrw: roundToTenThousand(
      currentPriceKrw * (factor / finalFactor),
    ),
  }));
}

function addMonths(month, monthsToAdd) {
  const [year, monthNumber] = month.split("-").map(Number);
  const targetMonth = year * 12 + monthNumber - 1 + monthsToAdd;
  return formatMonth(targetMonth);
}

export function getMarketAnalysis(vehicle, conditions) {
  validateMarketConditions(vehicle, conditions);
  const platformQuotes = getPlatformQuotes(vehicle, conditions);
  const currentPriceKrw = median(
    platformQuotes.map(({ medianPriceKrw }) => medianPriceKrw),
  );
  const allHistory = getHistoricalPrices(vehicle, currentPriceKrw);
  const history = allHistory.slice(-conditions.periodMonths);
  const prices = history.map(({ priceKrw }) => priceKrw);
  const firstPrice = prices[0];
  const highestPriceKrw = Math.max(...prices);
  const lowestPriceKrw = Math.min(...prices);

  return {
    platformQuotes,
    history,
    currentPriceKrw,
    highestPriceKrw,
    lowestPriceKrw,
    changePercent:
      firstPrice === 0 ? 0 : ((currentPriceKrw - firstPrice) / firstPrice) * 100,
    futureValue: {
      month: addMonths(MARKET_HISTORY_END, Math.round(conditions.ownershipYears * 12)),
      priceKrw: roundToTenThousand(
        currentPriceKrw *
          Math.pow(vehicle.annualDepreciationRate, conditions.ownershipYears),
      ),
      ownershipYears: conditions.ownershipYears,
    },
  };
}

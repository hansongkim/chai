import assert from "node:assert/strict";
import test from "node:test";
import {
  createBuyerProfile,
  estimateAnnualMileage,
  getSurveySteps,
  isSurveyComplete,
} from "./survey.js";

test("converts survey budget in 만원 to recommendation budget in KRW", () => {
  const answers = {
    purpose: "family",
    budgetManwon: 1_800,
    mileageUnknown: false,
    annualMileageKm: 12_000,
    ownershipYears: 5,
    priority: "space",
  };

  assert.deepEqual(createBuyerProfile(answers), {
    budgetKrw: 18_000_000,
    purpose: "family",
    annualMileageKm: 12_000,
    ownershipYears: 5,
    priority: "space",
  });
});

test("shows the mileage estimate question only for unknown annual mileage", () => {
  assert.equal(getSurveySteps({ mileageUnknown: false }).length, 5);
  assert.deepEqual(
    getSurveySteps({ mileageUnknown: true }),
    ["purpose", "budget", "mileage", "mileageEstimate", "ownership", "priority"],
  );
  assert.equal(estimateAnnualMileage(12, 5), 3_120);
  assert.equal(estimateAnnualMileage("", 5), null);
});

test("requires a complete estimate for unknown mileage and permits zero km", () => {
  const answers = {
    purpose: "commute",
    budgetManwon: 1_000,
    mileageUnknown: true,
    dailyMileageKm: 0,
    drivingDaysPerWeek: 3,
    annualMileageKm: 0,
    ownershipYears: 3,
    priority: "lowCost",
  };

  assert.equal(isSurveyComplete(answers), true);
  assert.equal(estimateAnnualMileage(0, 3), 0);
  assert.equal(
    isSurveyComplete({ ...answers, annualMileageKm: "" }),
    false,
  );
});

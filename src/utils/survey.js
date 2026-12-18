import { PRIORITIES, PURPOSES } from "../data/vehicles.js";

export const SURVEY_STEP_IDS = [
  "purpose",
  "budget",
  "mileage",
  "mileageEstimate",
  "ownership",
  "priority",
];

export const EMPTY_SURVEY_ANSWERS = {
  purpose: "",
  budgetManwon: "",
  mileageUnknown: null,
  annualMileageKm: "",
  dailyMileageKm: "",
  drivingDaysPerWeek: "",
  annualMileageManuallyAdjusted: false,
  ownershipYears: "",
  priority: "",
};

export function getSurveySteps(answers) {
  return answers.mileageUnknown === true
    ? SURVEY_STEP_IDS
    : SURVEY_STEP_IDS.filter((step) => step !== "mileageEstimate");
}

export function estimateAnnualMileage(dailyMileageKm, drivingDaysPerWeek) {
  if (
    dailyMileageKm === "" ||
    dailyMileageKm === null ||
    dailyMileageKm === undefined ||
    drivingDaysPerWeek === "" ||
    drivingDaysPerWeek === null ||
    drivingDaysPerWeek === undefined
  ) {
    return null;
  }

  const dailyKm = Number(dailyMileageKm);
  const daysPerWeek = Number(drivingDaysPerWeek);

  if (
    !Number.isFinite(dailyKm) ||
    dailyKm < 0 ||
    !Number.isInteger(daysPerWeek) ||
    daysPerWeek < 1 ||
    daysPerWeek > 7
  ) {
    return null;
  }

  return Math.round(dailyKm * daysPerWeek * 52);
}

export function isSurveyComplete(answers) {
  if (!answers || typeof answers !== "object") return false;

  const budgetManwon = Number(answers.budgetManwon);
  const annualMileageKm = Number(answers.annualMileageKm);
  const ownershipYears = Number(answers.ownershipYears);
  const hasMileageEstimate =
    answers.mileageUnknown !== true ||
    (estimateAnnualMileage(
      answers.dailyMileageKm,
      answers.drivingDaysPerWeek,
    ) !== null &&
      answers.annualMileageKm !== "");

  return (
    PURPOSES.some(({ id }) => id === answers.purpose) &&
    Number.isFinite(budgetManwon) &&
    budgetManwon > 0 &&
    (answers.mileageUnknown === true || answers.mileageUnknown === false) &&
    answers.annualMileageKm !== "" &&
    Number.isFinite(annualMileageKm) &&
    annualMileageKm >= 0 &&
    hasMileageEstimate &&
    Number.isFinite(ownershipYears) &&
    ownershipYears > 0 &&
    PRIORITIES.some(({ id }) => id === answers.priority)
  );
}

export function createBuyerProfile(answers) {
  if (!isSurveyComplete(answers)) {
    throw new TypeError("Complete the survey before creating a buyer profile");
  }

  return {
    budgetKrw: Number(answers.budgetManwon) * 10_000,
    purpose: answers.purpose,
    annualMileageKm: Number(answers.annualMileageKm),
    ownershipYears: Number(answers.ownershipYears),
    priority: answers.priority,
  };
}

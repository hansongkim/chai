import React, { useEffect, useState } from "react";
import { PURPOSES } from "./data/vehicles.js";
import { BRAND_LOGO, HOME_HERO_IMAGE } from "./data/vehicleImages.js";
import Results from "./components/Results.jsx";
import Survey from "./components/Survey.jsx";
import VehicleDetail from "./components/VehicleDetail.jsx";
import {
  EMPTY_SURVEY_ANSWERS,
  SURVEY_STEP_IDS,
  getSurveySteps,
  isSurveyComplete,
} from "./utils/survey.js";

const SURVEY_STORAGE_KEY = "chai-survey-state";

function getRoute() {
  if (window.location.hash === "#/survey") return { page: "survey" };
  if (window.location.hash === "#/results") return { page: "results" };
  const vehicleMatch = window.location.hash.match(/^#\/vehicle\/([^/]+)$/);
  if (vehicleMatch) {
    return { page: "vehicle", vehicleId: vehicleMatch[1] };
  }
  return { page: "home" };
}

function normalizeAnswers(savedAnswers = {}) {
  const answers = { ...EMPTY_SURVEY_ANSWERS, ...savedAnswers };
  const validNumber = (value) => {
    if (value === "" || value === null || value === undefined) return "";
    const number = Number(value);
    return Number.isFinite(number) ? number : "";
  };

  if (!PURPOSES.some(({ id }) => id === answers.purpose)) {
    answers.purpose = "";
  }
  answers.budgetManwon = validNumber(answers.budgetManwon);
  answers.annualMileageKm = validNumber(answers.annualMileageKm);
  answers.dailyMileageKm = validNumber(answers.dailyMileageKm);
  answers.drivingDaysPerWeek = validNumber(answers.drivingDaysPerWeek);
  answers.ownershipYears = validNumber(answers.ownershipYears);
  if (
    answers.mileageUnknown !== true &&
    answers.mileageUnknown !== false &&
    answers.mileageUnknown !== null
  ) {
    answers.mileageUnknown = null;
  }
  answers.annualMileageManuallyAdjusted =
    answers.annualMileageManuallyAdjusted === true;

  return answers;
}

function getInitialSurveyState() {
  const serialized = window.sessionStorage.getItem(SURVEY_STORAGE_KEY);
  if (serialized) {
    let savedState;
    try {
      savedState = JSON.parse(serialized);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      console.warn("Saved survey data was invalid and has been cleared.", error);
      window.sessionStorage.removeItem(SURVEY_STORAGE_KEY);
    }

    if (savedState && typeof savedState === "object") {
      const answers = normalizeAnswers(savedState.answers);
      const savedStep = SURVEY_STEP_IDS.includes(savedState.currentStep)
        ? savedState.currentStep
        : "purpose";
      const currentStep =
        savedStep === "mileageEstimate" && answers.mileageUnknown !== true
          ? "mileage"
          : savedStep;

      return { answers, currentStep };
    }
  }

  const savedPurpose = window.sessionStorage.getItem("chai-purpose");
  return {
    answers: normalizeAnswers({
      ...EMPTY_SURVEY_ANSWERS,
      purpose: PURPOSES.some(({ id }) => id === savedPurpose)
        ? savedPurpose
        : "",
    }),
    currentStep: "purpose",
  };
}

function Brand() {
  return (
    <a className="brand" href="#/" aria-label="차이 홈으로">
      <img className="brand-logo" src={BRAND_LOGO} alt="차이 chaAI" />
    </a>
  );
}

function Home() {
  return (
    <main className="home-page">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            첫 중고차, 나답게 고르는 방법
          </p>
          <h1 id="hero-title">
            같은 가격,
            <br />
            <span>다른 가치.</span>
          </h1>
          <p className="hero-description">
            차이(chaAI)가 내 조건을 먼저 듣고, 나에게 맞는 중고차를 찾아드려요.
          </p>
          <a className="primary-button" href="#/survey">
            내 조건으로 중고차 찾기
            <span className="button-arrow" aria-hidden="true">
              →
            </span>
          </a>
          <p className="hero-note">
            아직 차를 잘 몰라도 괜찮아요. 하나씩 같이 살펴봐요.
          </p>
        </div>

        <div className="hero-art">
          <img
            className="hero-image"
            src={HOME_HERO_IMAGE}
            alt="서로 다른 종류의 자동차 세 대"
          />
        </div>
      </section>
      <div className="hero-index" aria-hidden="true">
        <span>01</span>
        <span className="index-line" />
        <span>내 기준부터</span>
      </div>
    </main>
  );
}

export default function App() {
  const [route, setRoute] = useState(getRoute);
  const [surveyState, setSurveyState] = useState(getInitialSurveyState);
  const { answers, currentStep } = surveyState;

  useEffect(() => {
    const updateRoute = () => setRoute(getRoute());
    window.addEventListener("hashchange", updateRoute);
    return () => window.removeEventListener("hashchange", updateRoute);
  }, []);

  useEffect(() => {
    window.sessionStorage.setItem(
      SURVEY_STORAGE_KEY,
      JSON.stringify(surveyState),
    );
    if (answers.purpose) {
      window.sessionStorage.setItem("chai-purpose", answers.purpose);
    }
  }, [answers.purpose, surveyState]);

  function updateAnswer(field, value) {
    setSurveyState((previous) => ({
      ...previous,
      answers: { ...previous.answers, [field]: value },
    }));
  }

  function updateAnswers(updates) {
    setSurveyState((previous) => ({
      ...previous,
      answers: { ...previous.answers, ...updates },
    }));
  }

  function continueSurvey() {
    const steps = getSurveySteps(answers);
    const visibleStep = steps.includes(currentStep) ? currentStep : steps[0];
    const stepIndex = steps.indexOf(visibleStep);

    if (stepIndex === steps.length - 1) {
      if (isSurveyComplete(answers)) {
        window.location.hash = "#/results";
      }
      return;
    }

    setSurveyState((previous) => ({
      ...previous,
      currentStep: steps[stepIndex + 1],
    }));
  }

  function previousStep() {
    const steps = getSurveySteps(answers);
    const visibleStep = steps.includes(currentStep) ? currentStep : steps[0];
    const stepIndex = steps.indexOf(visibleStep);
    if (stepIndex > 0) {
      setSurveyState((previous) => ({
        ...previous,
        currentStep: steps[stepIndex - 1],
      }));
    }
  }

  function editConditions() {
    setSurveyState((previous) => ({
      ...previous,
      currentStep: "purpose",
    }));
    window.location.hash = "#/survey";
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <Brand />
        <div className="header-note">
          <span className="header-note-dot" aria-hidden="true" />
          내 첫 차를 위한 비교 가이드
        </div>
        {route.page !== "home" && (
          <a className="header-home-link" href="#/">
            홈으로
          </a>
        )}
      </header>
      {route.page === "survey" ? (
        <Survey
          answers={answers}
          currentStep={currentStep}
          onChange={updateAnswer}
          onChangeMany={updateAnswers}
          onContinue={continueSurvey}
          onPrevious={previousStep}
        />
      ) : route.page === "results" ? (
        <Results answers={answers} onEdit={editConditions} />
      ) : route.page === "vehicle" ? (
        <VehicleDetail
          key={route.vehicleId}
          vehicleId={route.vehicleId}
          answers={answers}
        />
      ) : (
        <Home />
      )}
      <footer className="site-footer">
        <span>차이(chaAI)</span>
        <span>좋은 선택은, 나를 아는 것부터.</span>
      </footer>
    </div>
  );
}

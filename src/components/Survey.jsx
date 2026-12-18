import React from "react";
import { PRIORITIES, PURPOSES } from "../data/vehicles.js";
import {
  estimateAnnualMileage,
  getSurveySteps,
} from "../utils/survey.js";

const PURPOSE_COPY = {
  commute: { label: "출퇴근", detail: "매일의 이동을 편하게" },
  family: { label: "가족 이동", detail: "함께 타는 시간을 안전하게" },
  weekend: { label: "주말 여행", detail: "떠나고 싶은 곳 어디든" },
  undecided: { label: "아직 모르겠어요", detail: "천천히 함께 찾아봐요" },
};

const PRIORITY_COPY = {
  lowCost: "차를 가지고 있는 동안 드는 돈",
  efficiency: "기름값을 아낄 수 있는 연비",
  space: "사람과 짐을 넉넉히 싣는 공간",
  comfort: "오래 타도 편안한 승차감",
  reliability: "정비 걱정과 수리 부담",
};

const MILEAGE_OPTIONS = [
  { value: 5_000, label: "5,000km", detail: "가끔 운전해요" },
  { value: 10_000, label: "10,000km", detail: "주말이나 근거리 위주" },
  { value: 15_000, label: "15,000km", detail: "출퇴근과 주말 운전" },
  { value: 20_000, label: "20,000km", detail: "운전하는 날이 많아요" },
  { value: "unknown", label: "잘 모르겠어요", detail: "운전 습관으로 계산할게요" },
];

const OWNERSHIP_OPTIONS = [1, 3, 5, 7, 10];
const QUESTION_COPY = {
  purpose: {
    kicker: "첫 번째 질문",
    title: "주로 어디에 차를 쓰실 예정인가요?",
    description: "가장 가까운 하나를 골라주세요.",
  },
  budget: {
    kicker: "두 번째 질문",
    title: "구매 예산은 어느 정도인가요?",
    description: "차량을 구매할 때 생각하는 금액을 알려주세요.",
  },
  mileage: {
    kicker: "세 번째 질문",
    title: "1년에 얼마나 주행할 것 같나요?",
    description: "정확하지 않아도 괜찮아요. 가장 가까운 값을 골라주세요.",
  },
  mileageEstimate: {
    kicker: "주행거리 알아보기",
    title: "하루에 보통 몇 km를, 일주일에 며칠 운전할 예정인가요?",
    description: "입력한 값으로 연간 주행거리를 계산해요.",
  },
  ownership: {
    kicker: "네 번째 질문",
    title: "차를 얼마나 오래 보유할 계획인가요?",
    description: "바꾸거나 팔기 전까지 예상하는 기간을 골라주세요.",
  },
  priority: {
    kicker: "마지막 질문",
    title: "차를 고를 때 가장 중요한 조건은 무엇인가요?",
    description: "하나를 고르면 추천 순위에 반영할게요.",
  },
};

function formatNumber(value) {
  return Number(value).toLocaleString("ko-KR");
}

function NumberField({ id, label, value, min, max, step = 1, unit, onChange }) {
  return (
    <label className="number-field" htmlFor={id}>
      <span className="number-field-label">{label}</span>
      <span className="number-input-wrap">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={onChange}
        />
        <span className="number-unit">{unit}</span>
      </span>
    </label>
  );
}

function ChoiceList({ options, selected, onSelect, labelledBy }) {
  return (
    <div className="purpose-options" role="group" aria-labelledby={labelledBy}>
      {options.map(({ id, label, detail }, index) => {
        const isSelected = selected === id;
        return (
          <button
            className={`purpose-option${isSelected ? " is-selected" : ""}`}
            key={id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(id)}
          >
            <span className="option-number">0{index + 1}</span>
            <span className="option-copy">
              <span className="option-label">{label}</span>
              <span className="option-detail">{detail}</span>
            </span>
            <span className="option-indicator" aria-hidden="true">
              {isSelected ? "✓" : "↗"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function getStepValidity(step, answers) {
  switch (step) {
    case "purpose":
      return PURPOSES.some(({ id }) => id === answers.purpose);
    case "budget":
      return Number.isFinite(Number(answers.budgetManwon)) &&
        Number(answers.budgetManwon) > 0;
    case "mileage":
      return (
        answers.mileageUnknown === true ||
        (answers.mileageUnknown === false &&
          answers.annualMileageKm !== "" &&
          Number.isFinite(Number(answers.annualMileageKm)) &&
          Number(answers.annualMileageKm) >= 0)
      );
    case "mileageEstimate":
      return (
        estimateAnnualMileage(
          answers.dailyMileageKm,
          answers.drivingDaysPerWeek,
        ) !== null &&
        answers.annualMileageKm !== "" &&
        Number.isFinite(Number(answers.annualMileageKm)) &&
        Number(answers.annualMileageKm) >= 0
      );
    case "ownership":
      return Number(answers.ownershipYears) > 0;
    case "priority":
      return PRIORITIES.some(({ id }) => id === answers.priority);
    default:
      return false;
  }
}

export default function Survey({
  answers,
  currentStep,
  onChange,
  onChangeMany,
  onContinue,
  onPrevious,
}) {
  const steps = getSurveySteps(answers);
  const step = steps.includes(currentStep) ? currentStep : steps[0];
  const stepIndex = steps.indexOf(step);
  const question = QUESTION_COPY[step];
  const canContinue = getStepValidity(step, answers);
  const isLastStep = step === "priority";

  function chooseMileage(value) {
    if (value === "unknown") {
      const estimate = estimateAnnualMileage(
        answers.dailyMileageKm,
        answers.drivingDaysPerWeek,
      );
      onChangeMany({
        mileageUnknown: true,
        annualMileageKm: estimate ?? "",
        annualMileageManuallyAdjusted: false,
      });
      return;
    }

    onChangeMany({
      mileageUnknown: false,
      annualMileageKm: value,
      annualMileageManuallyAdjusted: false,
    });
  }

  function changeDrivingPattern(field, value) {
    const dailyMileageKm =
      field === "dailyMileageKm" ? value : answers.dailyMileageKm;
    const drivingDaysPerWeek =
      field === "drivingDaysPerWeek" ? value : answers.drivingDaysPerWeek;
    const estimate = estimateAnnualMileage(
      dailyMileageKm,
      drivingDaysPerWeek,
    );

    onChangeMany({
      [field]: value,
      annualMileageKm: estimate ?? "",
      annualMileageManuallyAdjusted: false,
    });
  }

  const estimatedMileage = estimateAnnualMileage(
    answers.dailyMileageKm,
    answers.drivingDaysPerWeek,
  );

  return (
    <main className="survey-page">
      <section className="survey-content" aria-labelledby="survey-title">
        <div className="survey-progress">
          <span>나에게 맞는 차 찾기</span>
          <span>
            0{stepIndex + 1} <span className="progress-muted">/ 0{steps.length}</span>
          </span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="설문 진행률"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={stepIndex + 1}
        >
          <span style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} />
        </div>

        <p className="survey-kicker">{question.kicker}</p>
        <h1 id="survey-title">{question.title}</h1>
        <p className="survey-description">{question.description}</p>

        {step === "purpose" && (
          <ChoiceList
            options={PURPOSES.map(({ id }) => ({
              id,
              ...PURPOSE_COPY[id],
            }))}
            selected={answers.purpose}
            onSelect={(purpose) => onChange("purpose", purpose)}
            labelledBy="survey-title"
          />
        )}

        {step === "budget" && (
          <div className="number-field-group">
            <NumberField
              id="budget"
              label="구매 예산"
              value={answers.budgetManwon}
              min="1"
              step="50"
              unit="만원"
              onChange={(event) =>
                onChange(
                  "budgetManwon",
                  event.target.value === "" ? "" : Number(event.target.value),
                )
              }
            />
            <p className="field-hint">예: 1,500만원이라면 1500을 입력해 주세요.</p>
          </div>
        )}

        {step === "mileage" && (
          <ChoiceList
            options={MILEAGE_OPTIONS.map(({ value, label, detail }) => ({
              id: value,
              label,
              detail,
            }))}
            selected={
              answers.mileageUnknown
                ? "unknown"
                : answers.mileageUnknown === false
                  ? answers.annualMileageKm
                  : null
            }
            onSelect={chooseMileage}
            labelledBy="survey-title"
          />
        )}

        {step === "mileageEstimate" && (
          <div className="mileage-estimator">
            <div className="driving-pattern-fields">
              <NumberField
                id="daily-mileage"
                label="하루 평균 주행거리"
                value={answers.dailyMileageKm}
                min="0"
                unit="km"
                onChange={(event) =>
                  changeDrivingPattern(
                    "dailyMileageKm",
                    event.target.value === "" ? "" : Number(event.target.value),
                  )
                }
              />
              <label className="number-field" htmlFor="driving-days">
                <span className="number-field-label">일주일 운전 일수</span>
                <span className="number-input-wrap">
                  <select
                    id="driving-days"
                    value={answers.drivingDaysPerWeek}
                    onChange={(event) =>
                      changeDrivingPattern(
                        "drivingDaysPerWeek",
                        event.target.value === ""
                          ? ""
                          : Number(event.target.value),
                      )
                    }
                  >
                    <option value="">선택</option>
                    {Array.from({ length: 7 }, (_, index) => index + 1).map(
                      (days) => (
                        <option key={days} value={days}>
                          {days}일
                        </option>
                      ),
                    )}
                  </select>
                  <span className="number-unit">주</span>
                </span>
              </label>
            </div>
            <p className="mileage-formula">
              하루 거리 × 주간 운전 일수 × 52
              <span>
                {estimatedMileage === null
                  ? "운전 습관을 입력하면 예상값이 계산돼요."
                  : `계산값 ${formatNumber(estimatedMileage)}km/년`}
              </span>
            </p>
            <NumberField
              id="annual-mileage"
              label="연간 주행거리 (계산값 수정 가능)"
              value={answers.annualMileageKm}
              min="0"
              unit="km/년"
              onChange={(event) =>
                onChangeMany({
                  annualMileageKm:
                    event.target.value === "" ? "" : Number(event.target.value),
                  annualMileageManuallyAdjusted: true,
                })
              }
            />
          </div>
        )}

        {step === "ownership" && (
          <ChoiceList
            options={OWNERSHIP_OPTIONS.map((years) => ({
              id: years,
              label: `${years}년`,
              detail:
                years === 1
                  ? "짧게 타고 바꿀 계획"
                  : years >= 7
                    ? "오래 보유할 계획"
                    : "적당히 타고 바꿀 계획",
            }))}
            selected={answers.ownershipYears}
            onSelect={(years) => onChange("ownershipYears", years)}
            labelledBy="survey-title"
          />
        )}

        {step === "priority" && (
          <ChoiceList
            options={PRIORITIES.map(({ id }) => ({
              id,
              label: PRIORITY_COPY[id],
              detail: "",
            }))}
            selected={answers.priority}
            onSelect={(priority) => onChange("priority", priority)}
            labelledBy="survey-title"
          />
        )}

        <div className="survey-actions">
          {stepIndex > 0 ? (
            <button
              className="secondary-button"
              type="button"
              onClick={onPrevious}
            >
              ← 이전
            </button>
          ) : (
            <a className="secondary-button" href="#/">
              홈으로
            </a>
          )}
          <button
            className="primary-button survey-next-button"
            type="button"
            disabled={!canContinue}
            onClick={onContinue}
          >
            {isLastStep ? "추천 결과 보기" : "다음"}
            <span className="button-arrow" aria-hidden="true">
              →
            </span>
          </button>
        </div>
      </section>
    </main>
  );
}

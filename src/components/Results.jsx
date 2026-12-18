import React from "react";
import { PRIORITIES, PURPOSES } from "../data/vehicles.js";
import { createBuyerProfile, isSurveyComplete } from "../utils/survey.js";
import RecommendationBrowser from "./RecommendationBrowser.jsx";

function formatNumber(value) {
  return Number(value).toLocaleString("ko-KR");
}

function getPurposeLabel(purpose) {
  return PURPOSES.find(({ id }) => id === purpose)?.label ?? purpose;
}

function Results({ answers, onEdit }) {
  if (!isSurveyComplete(answers)) {
    return (
      <main className="results-page">
        <section className="results-empty" aria-labelledby="results-title">
          <p className="survey-kicker">차이(chaAI)</p>
          <h1 id="results-title">추천을 위해 조건을 먼저 알려주세요.</h1>
          <p>짧은 설문을 마치면 내 조건에 맞는 차를 찾아드릴게요.</p>
          <a className="primary-button" href="#/survey">
            설문 시작하기 <span className="button-arrow" aria-hidden="true">→</span>
          </a>
        </section>
      </main>
    );
  }

  const profile = createBuyerProfile(answers);
  const priorityLabel =
    PRIORITIES.find(({ id }) => id === profile.priority)?.label ??
    profile.priority;

  return (
    <main className="results-page">
      <section className="results-content" aria-labelledby="results-title">
        <p className="survey-kicker">내 조건으로 찾아봤어요</p>
        <div className="results-heading">
          <div>
            <h1 id="results-title">이런 차는 어떠세요?</h1>
            <p>입력한 조건을 기준으로 차종을 추천해요.</p>
          </div>
          <button className="edit-conditions" type="button" onClick={onEdit}>
            조건 수정
          </button>
        </div>

        <dl className="condition-summary">
          <div>
            <dt>주요 용도</dt>
            <dd>{getPurposeLabel(profile.purpose)}</dd>
          </div>
          <div>
            <dt>구매 예산</dt>
            <dd>{formatNumber(answers.budgetManwon)}만원</dd>
          </div>
          <div>
            <dt>연간 주행거리</dt>
            <dd>
              {formatNumber(profile.annualMileageKm)}km
              {answers.annualMileageManuallyAdjusted && (
                <span className="summary-note"> 직접 수정</span>
              )}
            </dd>
          </div>
          <div>
            <dt>예상 보유 기간</dt>
            <dd>{profile.ownershipYears}년</dd>
          </div>
          <div>
            <dt>중요한 조건</dt>
            <dd>{priorityLabel}</dd>
          </div>
        </dl>

        <RecommendationBrowser profile={profile} />
        <p className="demo-disclaimer">
          추천과 예상 비용은 설문 조건 및 가상 데모 데이터를 바탕으로 한 참고 정보예요.
        </p>
      </section>
    </main>
  );
}

export default Results;

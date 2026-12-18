import React, { useMemo, useState } from "react";
import { DEMO_DATA_NOTICE, VEHICLES } from "../data/vehicles.js";
import { DETAIL_AD_IMAGE, VEHICLE_IMAGES } from "../data/vehicleImages.js";
import { calculateTotalCost, rankVehicles } from "../utils/recommendations.js";
import { createBuyerProfile, isSurveyComplete } from "../utils/survey.js";
import { MARKET_PERIODS, getMarketAnalysis } from "../utils/market.js";

const DEFAULT_PROFILE = {
  budgetKrw: 20_000_000,
  purpose: "undecided",
  priority: "lowCost",
  annualMileageKm: 10_000,
  ownershipYears: 3,
};

function formatNumber(value) {
  return Number(value).toLocaleString("ko-KR");
}

function formatManwon(valueKrw) {
  return `${formatNumber(Math.round(valueKrw / 10_000))}만원`;
}

function formatMonth(month) {
  return month.replace("-", ".");
}

function MarketChart({ analysis, periodMonths }) {
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const width = 800;
  const height = 340;
  const left = 66;
  const top = 26;
  const bottom = 266;
  const actualRight = 650;
  const futureRight = 758;
  const allValues = [
    ...analysis.history.map(({ priceKrw }) => priceKrw),
    analysis.futureValue.priceKrw,
  ];
  const minValue = Math.min(...allValues);
  const maxValue = Math.max(...allValues);
  const range = Math.max(maxValue - minValue, 1);
  const yMin = minValue - range * 0.1;
  const yMax = maxValue + range * 0.1;
  const y = (price) => bottom - ((price - yMin) / (yMax - yMin)) * (bottom - top);
  const x = (index) =>
    left +
    (index / Math.max(analysis.history.length - 1, 1)) * (actualRight - left);
  const points = analysis.history.map((point, index) => ({
    ...point,
    x: x(index),
    y: y(point.priceKrw),
  }));
  const lastPoint = points[points.length - 1];
  const futurePoint = {
    x: futureRight,
    y: y(analysis.futureValue.priceKrw),
  };
  const historyPath = points
    .map(({ x: pointX, y: pointY }, index) =>
      `${index === 0 ? "M" : "L"} ${pointX} ${pointY}`,
    )
    .join(" ");
  const priceTicks = Array.from({ length: 5 }, (_, index) => {
    const price = yMin + ((yMax - yMin) / 4) * index;
    return { price, y: y(price) };
  });
  const startLabel = analysis.history[0].month;
  const middleLabel =
    analysis.history[Math.floor((analysis.history.length - 1) / 2)].month;
  const latestLabel = analysis.history.at(-1).month;

  return (
    <div className="market-chart-wrap">
      <svg
        className="market-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${periodMonths}개월 중고차 시세와 보유 후 잔존가치 추정 그래프`}
      >
        {priceTicks.map(({ price, y: tickY }) => (
          <g key={price}>
            <line
              x1={left}
              y1={tickY}
              x2={futureRight}
              y2={tickY}
              className="chart-grid-line"
            />
            <text x={left - 10} y={tickY + 4} textAnchor="end" className="chart-axis-label">
              {formatManwon(price)}
            </text>
          </g>
        ))}
        <line x1={left} y1={bottom} x2={futureRight} y2={bottom} className="chart-axis-line" />
        <path d={historyPath} className="chart-history-line" />
        <path
          d={`M ${lastPoint.x} ${lastPoint.y} L ${futurePoint.x} ${futurePoint.y}`}
          className="chart-forecast-line"
        />
        {points.map((point) => (
          <circle
            key={point.month}
            cx={point.x}
            cy={point.y}
            r="5"
            className="chart-history-point"
            tabIndex="0"
            aria-label={`${point.month}: ${formatManwon(point.priceKrw)}`}
            onMouseEnter={() => setHoveredPoint(point)}
            onMouseLeave={() => setHoveredPoint(null)}
            onFocus={() => setHoveredPoint(point)}
            onBlur={() => setHoveredPoint(null)}
          >
            <title>{`${point.month}: ${formatManwon(point.priceKrw)}`}</title>
          </circle>
        ))}
        <circle
          cx={futurePoint.x}
          cy={futurePoint.y}
          r="6"
          className="chart-forecast-point"
        />
        <text x={left} y={bottom + 24} className="chart-axis-label">
          {formatMonth(startLabel)}
        </text>
        <text
          x={(left + actualRight) / 2}
          y={bottom + 24}
          textAnchor="middle"
          className="chart-axis-label"
        >
          {formatMonth(middleLabel)}
        </text>
        <text
          x={actualRight}
          y={bottom + 24}
          textAnchor="end"
          className="chart-axis-label"
        >
          {formatMonth(latestLabel)}
        </text>
        <text
          x={futureRight}
          y={bottom + 24}
          textAnchor="end"
          className="chart-forecast-label"
        >
          보유 종료 예상
        </text>
      </svg>
      <p className="chart-tooltip" aria-live="polite">
        {hoveredPoint
          ? `${hoveredPoint.month} 예시 시세: ${formatManwon(hoveredPoint.priceKrw)}`
          : "그래프의 월별 지점에 마우스를 올리면 해당 시점의 시세를 볼 수 있어요."}
      </p>
    </div>
  );
}

function PeriodStats({ analysis }) {
  const changeSign = analysis.changePercent > 0 ? "+" : "";
  return (
    <dl className="market-period-stats">
      <div>
        <dt>현재 예시 시세</dt>
        <dd>{formatManwon(analysis.currentPriceKrw)}</dd>
      </div>
      <div>
        <dt>기간 내 최고가</dt>
        <dd>{formatManwon(analysis.highestPriceKrw)}</dd>
      </div>
      <div>
        <dt>기간 내 최저가</dt>
        <dd>{formatManwon(analysis.lowestPriceKrw)}</dd>
      </div>
      <div>
        <dt>기간 변동률</dt>
        <dd className={analysis.changePercent >= 0 ? "market-up" : "market-down"}>
          {changeSign}{analysis.changePercent.toFixed(1)}%
        </dd>
      </div>
    </dl>
  );
}

export default function VehicleDetail({ vehicleId, answers }) {
  const vehicle = VEHICLES.find(({ id }) => id === vehicleId);
  const hasSavedProfile = isSurveyComplete(answers);
  const profile = hasSavedProfile
    ? createBuyerProfile(answers)
    : DEFAULT_PROFILE;

  if (!vehicle) {
    return (
      <main className="vehicle-detail-page">
        <section className="detail-not-found">
          <h1>차량 정보를 찾을 수 없어요.</h1>
          <a className="secondary-button" href="#/results">
            추천 결과로 돌아가기
          </a>
        </section>
      </main>
    );
  }

  return (
    <VehicleDetailContent
      key={vehicle.id}
      vehicle={vehicle}
      profile={profile}
      hasSavedProfile={hasSavedProfile}
    />
  );
}

function VehicleDetailContent({ vehicle, profile, hasSavedProfile }) {
  const vehicleImage = VEHICLE_IMAGES[vehicle.image];
  const recommendation = useMemo(
    () => rankVehicles(profile).find(({ id }) => id === vehicle.id),
    [profile, vehicle.id],
  );
  const totalCost = calculateTotalCost(vehicle, profile);
  const recommendedYear = vehicle.marketData.referenceYear;
  const initialMileage = vehicle.marketData.referenceMileageKm;
  const [modelYear, setModelYear] = useState(recommendedYear);
  const [mileageKm, setMileageKm] = useState(initialMileage);
  const [trimId, setTrimId] = useState(vehicle.defaultTrimId);
  const [periodMonths, setPeriodMonths] = useState(36);
  const conditions = {
    modelYear,
    mileageKm,
    trimId,
    periodMonths,
    ownershipYears: profile.ownershipYears,
  };
  const analysis = useMemo(
    () => getMarketAnalysis(vehicle, conditions),
    [vehicle, modelYear, mileageKm, trimId, periodMonths, profile.ownershipYears],
  );
  const currentDepreciationPercent =
    ((vehicle.newCarPriceKrw - analysis.currentPriceKrw) /
      vehicle.newCarPriceKrw) *
    100;

  if (!vehicleImage) {
    throw new Error(`Missing vehicle image: ${vehicle.image}`);
  }

  return (
    <main className="vehicle-detail-page">
      <a className="detail-back-link" href="#/results">
        ← 추천 결과로 돌아가기
      </a>

      <section className="vehicle-detail-hero" aria-labelledby="vehicle-title">
        <img src={vehicleImage} alt={`${vehicle.name} 차량 예시`} />
        <div className="vehicle-detail-intro">
          <p className="survey-kicker">{vehicle.type} · 가상 데이터 분석</p>
          <h1 id="vehicle-title">{vehicle.name}</h1>
          <p className="vehicle-detail-lead">
            추천 연식 {vehicle.recommendedYearRange.min}~
            {vehicle.recommendedYearRange.max}년식 ·{" "}
            {formatNumber(vehicle.recommendedMileageKm.min)}~
            {formatNumber(vehicle.recommendedMileageKm.max)}km
          </p>
          <div className="vehicle-detail-prices">
            <div>
              <span>신차 출고가 예시</span>
              <strong>{formatManwon(vehicle.newCarPriceKrw)}</strong>
            </div>
            <div>
              <span>현재 중고 시세 예시</span>
              <strong>{formatManwon(analysis.currentPriceKrw)}</strong>
            </div>
            <div>
              <span>신차 대비 감가율</span>
              <strong>{currentDepreciationPercent.toFixed(1)}%</strong>
            </div>
            <div>
              <span>{profile.ownershipYears}년 예상 총소유비용</span>
              <strong>{formatManwon(totalCost.totalCostKrw)}</strong>
              <small>
                연간 {formatNumber(profile.annualMileageKm)}km 주행 기준
              </small>
            </div>
          </div>
        </div>
      </section>

      <section className="detail-section" aria-labelledby="specifications-title">
        <div className="detail-section-heading">
          <div>
            <p className="survey-kicker">차량 기본 정보</p>
            <h2 id="specifications-title">주요 제원</h2>
          </div>
          <span className="demo-label">모두 가상 예시</span>
        </div>
        <dl className="vehicle-specification-grid">
          <div><dt>차급</dt><dd>{vehicle.type}</dd></div>
          <div><dt>엔진</dt><dd>{vehicle.specifications.engine}</dd></div>
          <div><dt>변속기</dt><dd>{vehicle.specifications.transmission}</dd></div>
          <div><dt>구동 방식</dt><dd>{vehicle.specifications.drivetrain}</dd></div>
          <div><dt>승차 정원</dt><dd>{vehicle.specifications.seats}명</dd></div>
          <div><dt>공인 연비 예시</dt><dd>{vehicle.fuelEfficiencyKmPerLiter}km/L</dd></div>
        </dl>
        <div className="vehicle-pros-cons">
          <div>
            <h3>이런 점이 좋아요</h3>
            <ul>{vehicle.pros.map((pro) => <li key={pro}>{pro}</li>)}</ul>
          </div>
          <div>
            <h3>이 점은 확인해요</h3>
            <ul>{vehicle.cons.map((con) => <li key={con}>{con}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="detail-section recommendation-rationale" aria-labelledby="rationale-title">
        <div className="detail-section-heading">
          <div>
            <p className="survey-kicker">내 조건을 반영한 추천</p>
            <h2 id="rationale-title">추천 이유와 살펴볼 구간</h2>
          </div>
        </div>
        <ul className="detail-reasons">
          {(recommendation?.reasons ?? []).map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        <div className="recommended-range-grid">
          <article>
            <h3>
              {vehicle.recommendedYearRange.min}~
              {vehicle.recommendedYearRange.max}년식
            </h3>
            <p>{vehicle.recommendedYearReason}</p>
          </article>
          <article>
            <h3>
              {formatNumber(vehicle.recommendedMileageKm.min)}~
              {formatNumber(vehicle.recommendedMileageKm.max)}km
            </h3>
            <p>{vehicle.recommendedMileageReason}</p>
          </article>
        </div>
      </section>

      <section className="detail-section market-section" aria-labelledby="market-title">
        <div className="detail-section-heading">
          <div>
            <p className="survey-kicker">조건을 바꿔 비교해 보세요</p>
            <h2 id="market-title">플랫폼별 중고차 시세</h2>
          </div>
          <span className="demo-label">가상 매물</span>
        </div>
        <div className="market-condition-controls">
          <label>
            <span>연식</span>
            <select
              value={modelYear}
              onChange={(event) => setModelYear(Number(event.target.value))}
            >
              {Array.from({ length: 10 }, (_, index) => 2017 + index).map(
                (year) => (
                  <option value={year} key={year}>{year}년식</option>
                ),
              )}
            </select>
          </label>
          <label>
            <span>주행거리</span>
            <div className="detail-number-input">
              <input
                type="number"
                min="0"
                max="300000"
                step="1000"
                value={mileageKm}
                onChange={(event) =>
                  setMileageKm(
                    event.target.value === "" ? 0 : Number(event.target.value),
                  )
                }
              />
              <span>km</span>
            </div>
          </label>
          <label>
            <span>트림</span>
            <select
              value={trimId}
              onChange={(event) => setTrimId(event.target.value)}
            >
              {vehicle.trims.map((trim) => (
                <option value={trim.id} key={trim.id}>{trim.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="platform-quotes">
          <div className="platform-quotes-head">
            <span>플랫폼</span>
            <span>최저가</span>
            <span>중앙값</span>
            <span>최고가</span>
            <span>매물 수</span>
          </div>
          {analysis.platformQuotes.map((quote) => (
            <div className="platform-quote-row" key={quote.platformId}>
              <strong>{quote.platformName}</strong>
              <span>{formatManwon(quote.lowestPriceKrw)}</span>
              <span>{formatManwon(quote.medianPriceKrw)}</span>
              <span>{formatManwon(quote.highestPriceKrw)}</span>
              <span>{quote.listingCount}대</span>
            </div>
          ))}
        </div>
        <p className="market-data-notice">
          엔카·K Car·KB차차차 실제 수집 데이터가 아닌, 같은 연식·주행거리·트림 조건을 가정한 실습용 가상 시세예요.
        </p>
      </section>

      <section className="detail-section trend-section" aria-labelledby="trend-title">
        <div className="detail-section-heading trend-heading">
          <div>
            <p className="survey-kicker">월별 가격 흐름</p>
            <h2 id="trend-title">중고 시세 추이</h2>
          </div>
          <div className="period-selector" aria-label="시세 조회 기간">
            {MARKET_PERIODS.map(({ months, label }) => (
              <button
                type="button"
                key={months}
                aria-pressed={periodMonths === months}
                className={periodMonths === months ? "is-selected" : ""}
                onClick={() => setPeriodMonths(months)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <PeriodStats analysis={analysis} />
        <MarketChart analysis={analysis} periodMonths={periodMonths} />
        <div className="chart-legend">
          <span><i className="legend-historical" />과거 시세 예시</span>
          <span><i className="legend-forecast" />보유 기간 후 잔존가치 추정</span>
          <strong>
            {analysis.futureValue.month} 예상 잔존가치{" "}
            {formatManwon(analysis.futureValue.priceKrw)}
          </strong>
        </div>
        <p className="market-data-notice">
          시세 흐름과 미래 잔존가치는 실습용 가상 데이터이며 실제 거래가를 예측하지 않아요.
        </p>
      </section>

      <section className="detail-section maintenance-section" aria-labelledby="maintenance-title">
        <div className="detail-section-heading">
          <div>
            <p className="survey-kicker">실습용 가상 정비 사례</p>
            <h2 id="maintenance-title">구매 전 확인할 점</h2>
          </div>
          <span className="demo-label">가상 사례</span>
        </div>
        <div className="maintenance-list">
          {vehicle.maintenanceCases.map((item) => (
            <article
              className="maintenance-case"
              key={`${item.modelYear}-${item.issue}`}
            >
              <p className="maintenance-case-range">
                {item.modelYear}년식 ·{" "}
                {formatNumber(item.mileageRangeKm.min)}~
                {formatNumber(item.mileageRangeKm.max)}km 예시
              </p>
              <h3>{item.issue}</h3>
              <p>
                수리비 예시 <strong>{formatManwon(item.repairCostKrw)}</strong>
              </p>
              <p className="maintenance-seller-question">
                판매자에게 물어보기: “{item.sellerQuestion}”
              </p>
            </article>
          ))}
        </div>
      </section>

      <aside className="detail-ad-banner" aria-label="가상 광고">
        <img src={DETAIL_AD_IMAGE} alt="" />
        <div>
          <strong>가상 광고 · 멍멍카센터</strong>
          <p>엔진 소리가 이상한가요? 일단 들어드립니다.</p>
        </div>
      </aside>

      <p className="detail-data-disclaimer">{DEMO_DATA_NOTICE}</p>
      <a className="detail-return-button" href="#/results">
        추천 결과로 돌아가기
      </a>
      {!hasSavedProfile && (
        <p className="detail-profile-note">
          설문 조건이 없어 기본 3년 보유 예시로 계산했어요.
        </p>
      )}
    </main>
  );
}

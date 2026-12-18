import React, { useEffect, useMemo, useState } from "react";
import { VEHICLE_IMAGES } from "../data/vehicleImages.js";
import { rankVehicles } from "../utils/recommendations.js";
import { getMarketAnalysis } from "../utils/market.js";
import {
  createRecommendationState,
  dismissRecommendation,
  restoreRecommendationState,
  toggleRecommendationPin,
  undoRecommendationDismissal,
} from "../utils/recommendationSession.js";

const RECOMMENDATION_STORAGE_KEY = "chai-recommendation-session";

function formatNumber(value) {
  return Number(value).toLocaleString("ko-KR");
}

function formatManwon(valueKrw) {
  return `${formatNumber(Math.round(valueKrw / 10_000))}만원`;
}

function getProfileKey(profile) {
  return JSON.stringify(profile);
}

function readRecommendationState(profileKey, rankedVehicles) {
  const serialized = window.sessionStorage.getItem(RECOMMENDATION_STORAGE_KEY);
  if (!serialized) return createRecommendationState(rankedVehicles);

  let savedState;
  try {
    savedState = JSON.parse(serialized);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    console.warn("Saved recommendation state was invalid and has been cleared.", error);
    window.sessionStorage.removeItem(RECOMMENDATION_STORAGE_KEY);
    return createRecommendationState(rankedVehicles);
  }

  if (savedState?.profileKey !== profileKey) {
    return createRecommendationState(rankedVehicles);
  }

  return restoreRecommendationState(savedState, rankedVehicles);
}

function RecommendationCard({
  vehicle,
  index,
  isPinned,
  onTogglePin,
  onDismiss,
}) {
  if (!vehicle) {
    return (
      <article className="recommendation-card recommendation-card-empty">
        <div className="recommendation-rank">0{index + 1}</div>
        <div className="empty-slot-copy">
          <h2>다른 후보를 모두 확인했어요</h2>
          <button
            className="restore-candidate-button"
            type="button"
            onClick={onDismiss}
          >
            제외 취소
          </button>
        </div>
      </article>
    );
  }

  const image = VEHICLE_IMAGES[vehicle.image];
  if (!image) {
    throw new Error(`Missing vehicle image: ${vehicle.image}`);
  }

  return (
    <article
      className={`recommendation-card recommendation-card-full${isPinned ? " is-pinned" : ""}`}
      data-vehicle-id={vehicle.id}
    >
      <div className="recommendation-rank">0{index + 1}</div>
      <img
        className="recommendation-image"
        src={image}
        alt={`${vehicle.name} 차량 예시`}
      />
      <div className="recommendation-copy">
        <p className="recommendation-type">{vehicle.type}</p>
        <h2>{vehicle.name}</h2>
        <ul>
          {vehicle.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        <dl className="vehicle-specs">
          <div>
            <dt>추천 연식</dt>
            <dd>
              {vehicle.recommendedYearRange.min}~
              {vehicle.recommendedYearRange.max}년식
            </dd>
          </div>
          <div>
            <dt>추천 주행거리</dt>
            <dd>
              {formatNumber(vehicle.recommendedMileageKm.min)}~
              {formatNumber(vehicle.recommendedMileageKm.max)}km
            </dd>
          </div>
          <div>
            <dt>예시 가격대</dt>
            <dd>
              {formatManwon(vehicle.priceRangeKrw.min)}~
              {formatManwon(vehicle.priceRangeKrw.max)}
            </dd>
          </div>
          <div>
            <dt>예상 보유 총비용</dt>
            <dd>{formatManwon(vehicle.estimatedTotalCost.totalCostKrw)}</dd>
          </div>
        </dl>
        <div className="recommendation-actions">
          <a className="detail-analysis-link" href={`#/vehicle/${vehicle.id}`}>
            상세 분석
          </a>
          <button
            className={`pin-candidate-button${isPinned ? " is-pinned" : ""}`}
            type="button"
            aria-pressed={isPinned}
            onClick={onTogglePin}
          >
            {isPinned ? "고정 해제" : "관심 차량 고정"}
          </button>
          {!isPinned && (
            <button
              className="dismiss-candidate-button"
              type="button"
              onClick={onDismiss}
            >
              마음에 안 들어요
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function CandidateTrendChart({ vehicles, metrics }) {
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const palette = ["#356a57", "#e1764f", "#5476a4"];
  const series = vehicles
    .map((vehicle, index) =>
      vehicle
        ? {
            id: vehicle.id,
            name: vehicle.name,
            color: palette[index],
            history: metrics[index].history,
          }
        : null,
    )
    .filter(Boolean);

  if (series.length === 0) {
    return <p className="comparison-chart-empty">표시할 후보가 없습니다.</p>;
  }

  const width = 760;
  const height = 250;
  const left = 64;
  const right = 738;
  const top = 20;
  const bottom = 194;
  const prices = series.flatMap(({ history }) =>
    history.map(({ priceKrw }) => priceKrw),
  );
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const range = Math.max(maxPrice - minPrice, 1);
  const yMin = minPrice - range * 0.08;
  const yMax = maxPrice + range * 0.08;
  const getY = (price) =>
    bottom - ((price - yMin) / (yMax - yMin)) * (bottom - top);
  const chartSeries = series.map((item) => {
    const points = item.history.map((point, index) => ({
      ...point,
      x: left + (index / (item.history.length - 1)) * (right - left),
      y: getY(point.priceKrw),
    }));
    return {
      ...item,
      points,
      path: points
        .map(({ x, y }, index) => `${index === 0 ? "M" : "L"} ${x} ${y}`)
        .join(" "),
    };
  });
  const ticks = Array.from({ length: 5 }, (_, index) => {
    const price = yMin + (range * 1.16 * index) / 4;
    return { price, y: getY(price) };
  });
  const months = series[0].history;
  const monthLabels = [
    months[0].month,
    months[Math.floor((months.length - 1) / 2)].month,
    months.at(-1).month,
  ];

  return (
    <div className="comparison-trend">
      <h3>후보별 최근 3년 시세 흐름</h3>
      <div className="comparison-trend-chart">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="현재 추천 후보들의 최근 3년 월별 예시 시세 비교"
        >
          {ticks.map(({ price, y }) => (
            <g key={price}>
              <line
                x1={left}
                y1={y}
                x2={right}
                y2={y}
                className="chart-grid-line"
              />
              <text
                x={left - 8}
                y={y + 3}
                textAnchor="end"
                className="chart-axis-label"
              >
                {formatManwon(price)}
              </text>
            </g>
          ))}
          {chartSeries.map((item) => (
            <g key={item.id}>
              <path
                d={item.path}
                fill="none"
                stroke={item.color}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {item.points.map((point) => (
                <circle
                  key={point.month}
                  cx={point.x}
                  cy={point.y}
                  r="4"
                  fill={item.color}
                  stroke="#f6f5f0"
                  strokeWidth="1.5"
                  tabIndex="0"
                  aria-label={`${item.name} ${point.month}: ${formatManwon(point.priceKrw)}`}
                  onMouseEnter={() =>
                    setHoveredPoint({ ...point, name: item.name })
                  }
                  onMouseLeave={() => setHoveredPoint(null)}
                  onFocus={() =>
                    setHoveredPoint({ ...point, name: item.name })
                  }
                  onBlur={() => setHoveredPoint(null)}
                >
                  <title>
                    {`${item.name} ${point.month}: ${formatManwon(point.priceKrw)}`}
                  </title>
                </circle>
              ))}
            </g>
          ))}
          {monthLabels.map((month, index) => (
            <text
              key={month}
              x={left + ((right - left) * index) / 2}
              y={bottom + 22}
              textAnchor={index === 0 ? "start" : index === 2 ? "end" : "middle"}
              className="chart-axis-label"
            >
              {month.replace("-", ".")}
            </text>
          ))}
        </svg>
      </div>
      <div className="comparison-trend-legend">
        {chartSeries.map((item) => (
          <span key={item.id}>
            <i style={{ backgroundColor: item.color }} />
            {item.name}
          </span>
        ))}
      </div>
      <p className="chart-tooltip" aria-live="polite">
        {hoveredPoint
          ? `${hoveredPoint.name} ${hoveredPoint.month}: ${formatManwon(hoveredPoint.priceKrw)}`
          : "그래프의 지점에 마우스를 올리면 해당 월의 가격을 볼 수 있어요."}
      </p>
    </div>
  );
}

function ComparisonTable({ vehicles, ownershipYears }) {
  const metrics = vehicles.map((vehicle) => {
    if (!vehicle) return null;
    const market = getMarketAnalysis(vehicle, {
      modelYear: vehicle.marketData.referenceYear,
      mileageKm: vehicle.marketData.referenceMileageKm,
      trimId: vehicle.defaultTrimId,
      periodMonths: 36,
      ownershipYears,
    });

    return {
      depreciationPercent:
        ((vehicle.newCarPriceKrw - market.currentPriceKrw) /
          vehicle.newCarPriceKrw) *
        100,
      expectedResaleValueKrw:
        vehicle.estimatedTotalCost.expectedResalePriceKrw,
      totalCostKrw: vehicle.estimatedTotalCost.totalCostKrw,
      history: market.history,
    };
  });
  const rows = [
    {
      label: "예시 가격대",
      value: (vehicle) =>
        `${formatManwon(vehicle.priceRangeKrw.min)}~${formatManwon(vehicle.priceRangeKrw.max)}`,
      measure: (vehicle) =>
        (vehicle.priceRangeKrw.min + vehicle.priceRangeKrw.max) / 2,
      favorable: "low",
    },
    {
      label: "신차 출고가 예시",
      value: (vehicle) => formatManwon(vehicle.newCarPriceKrw),
      measure: (vehicle) => vehicle.newCarPriceKrw,
      favorable: "low",
    },
    {
      label: "신차 대비 감가율",
      value: (vehicle, metric) =>
        `${metric.depreciationPercent.toFixed(1)}%`,
      measure: (_vehicle, metric) => metric.depreciationPercent,
      favorable: "high",
    },
    {
      label: "추천 연식",
      value: (vehicle) =>
        `${vehicle.recommendedYearRange.min}~${vehicle.recommendedYearRange.max}년식`,
      measure: (vehicle) =>
        (vehicle.recommendedYearRange.min + vehicle.recommendedYearRange.max) / 2,
      favorable: "high",
    },
    {
      label: "추천 주행거리",
      value: (vehicle) =>
        `${formatNumber(vehicle.recommendedMileageKm.min)}~${formatNumber(vehicle.recommendedMileageKm.max)}km`,
      measure: (vehicle) =>
        (vehicle.recommendedMileageKm.min + vehicle.recommendedMileageKm.max) / 2,
      favorable: "low",
    },
    {
      label: "연비 예시",
      value: (vehicle) => `${vehicle.fuelEfficiencyKmPerLiter}km/L`,
      measure: (vehicle) => vehicle.fuelEfficiencyKmPerLiter,
      favorable: "high",
    },
    {
      label: "예상 잔존가치",
      value: (vehicle, metric) => formatManwon(metric.expectedResaleValueKrw),
      measure: (_vehicle, metric) => metric.expectedResaleValueKrw,
      favorable: "high",
    },
    {
      label: `${ownershipYears}년 보유 예상 총비용`,
      value: (vehicle, metric) => formatManwon(metric.totalCostKrw),
      measure: (_vehicle, metric) => metric.totalCostKrw,
      favorable: "low",
    },
  ];

  function getBestValue(row) {
    if (!row.favorable) return null;
    const values = vehicles
      .map((vehicle, index) => {
        if (!vehicle) return null;
        return row.measure(vehicle, metrics[index]);
      })
      .filter((value) => Number.isFinite(value));
    if (values.length === 0) return null;
    return row.favorable === "low"
      ? Math.min(...values)
      : Math.max(...values);
  }

  return (
    <section className="comparison-section" aria-labelledby="comparison-title">
      <div className="comparison-heading">
        <h2 id="comparison-title">한눈에 비교하기</h2>
        <p>카드와 같은 순서로 조건을 비교해요.</p>
      </div>
      <div className="comparison-scroll">
        <table className="comparison-table">
          <thead>
            <tr>
              <th scope="col">비교 항목</th>
              {vehicles.map((vehicle, index) => (
                <th scope="col" key={`slot-${index}`}>
                  {vehicle?.name ?? "후보 없음"}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const bestValue = getBestValue(row);
              return (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {vehicles.map((vehicle, index) => (
                    <td
                      className={
                        vehicle &&
                        bestValue !== null &&
                        row.measure(vehicle, metrics[index]) === bestValue
                          ? "comparison-best"
                          : ""
                      }
                      key={`slot-${index}`}
                    >
                      {vehicle ? row.value(vehicle, metrics[index]) : "—"}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="comparison-note">
        가격과 예상 총비용은 가상 데모 데이터 기준이며 실제 매물과 다를 수 있어요.
      </p>
      <CandidateTrendChart vehicles={vehicles} metrics={metrics} />
    </section>
  );
}

export default function RecommendationBrowser({ profile }) {
  const rankedVehicles = useMemo(() => rankVehicles(profile), [profile]);
  const profileKey = getProfileKey(profile);
  const [recommendationState, setRecommendationState] = useState(() =>
    readRecommendationState(profileKey, rankedVehicles),
  );

  useEffect(() => {
    window.sessionStorage.setItem(
      RECOMMENDATION_STORAGE_KEY,
      JSON.stringify({ profileKey, ...recommendationState }),
    );
  }, [profileKey, recommendationState]);

  const vehiclesById = new Map(
    rankedVehicles.map((vehicle) => [vehicle.id, vehicle]),
  );
  const slotVehicles = recommendationState.slots.map((id) =>
    id ? vehiclesById.get(id) ?? null : null,
  );

  function dismiss(slotIndex) {
    setRecommendationState((state) =>
      dismissRecommendation(state, slotIndex, rankedVehicles),
    );
  }

  function togglePin(slotIndex) {
    setRecommendationState((state) =>
      toggleRecommendationPin(state, slotIndex),
    );
  }

  function undoDismissal(slotIndex) {
    setRecommendationState((state) =>
      undoRecommendationDismissal(state, slotIndex),
    );
  }

  return (
    <div className="recommendation-browser">
      <div className="recommendation-list">
        {slotVehicles.map((vehicle, index) => (
          <RecommendationCard
            key={`slot-${index}`}
            vehicle={vehicle}
            index={index}
            isPinned={
              vehicle
                ? recommendationState.pinnedIds.includes(vehicle.id)
                : false
            }
            onTogglePin={() => togglePin(index)}
            onDismiss={() =>
              vehicle ? dismiss(index) : undoDismissal(index)
            }
          />
        ))}
      </div>
      <ComparisonTable
        vehicles={slotVehicles}
        ownershipYears={profile.ownershipYears}
      />
    </div>
  );
}

import assert from "node:assert/strict";
import test from "node:test";
import { rankVehicles } from "./recommendations.js";
import {
  createRecommendationState,
  dismissRecommendation,
  restoreRecommendationState,
  toggleRecommendationPin,
  undoRecommendationDismissal,
} from "./recommendationSession.js";

const profile = {
  budgetKrw: 15_000_000,
  purpose: "commute",
  priority: "lowCost",
  annualMileageKm: 10_000,
  ownershipYears: 4,
};
const rankedVehicles = rankVehicles(profile);

test("replaces only a dismissed middle slot with the next ranked unseen car", () => {
  const initial = createRecommendationState(rankedVehicles);
  const [first, second, third] = initial.slots;
  const replacement = rankedVehicles[3].id;

  const next = dismissRecommendation(initial, 1, rankedVehicles);

  assert.deepEqual(next.slots, [first, replacement, third]);
  assert.deepEqual(next.dismissed, [{ id: second, slotIndex: 1 }]);
});

test("keeps a pinned car in place until it is unpinned", () => {
  const initial = createRecommendationState(rankedVehicles);
  const pinned = toggleRecommendationPin(initial, 0);
  const firstVehicleId = pinned.slots[0];

  assert.equal(dismissRecommendation(pinned, 0, rankedVehicles), pinned);

  const afterOtherSlotChanges = dismissRecommendation(
    pinned,
    1,
    rankedVehicles,
  );
  assert.equal(afterOtherSlotChanges.slots[0], firstVehicleId);
  assert.ok(afterOtherSlotChanges.pinnedIds.includes(firstVehicleId));

  const unpinned = toggleRecommendationPin(afterOtherSlotChanges, 0);
  const afterDismiss = dismissRecommendation(unpinned, 0, rankedVehicles);
  assert.notEqual(afterDismiss.slots[0], firstVehicleId);
  assert.ok(!afterDismiss.pinnedIds.includes(firstVehicleId));
});

test("restores pinned and dismissed choices for the same recommendation session", () => {
  const initial = createRecommendationState(rankedVehicles);
  const pinned = toggleRecommendationPin(initial, 0);
  const changed = dismissRecommendation(pinned, 1, rankedVehicles);
  const restored = restoreRecommendationState(changed, rankedVehicles);

  assert.deepEqual(restored, changed);
});

test("shows an empty slot when candidates run out and restores the last exclusion", () => {
  let state = createRecommendationState(rankedVehicles);
  const seen = new Set(state.slots);

  while (state.slots[0] !== null) {
    state = dismissRecommendation(state, 0, rankedVehicles);
    const visibleId = state.slots[0];
    if (visibleId) {
      assert.ok(!seen.has(visibleId));
      seen.add(visibleId);
    }
  }

  const lastDismissedId = state.dismissed.at(-1).id;
  const restored = undoRecommendationDismissal(state, 0);

  assert.equal(restored.slots[0], lastDismissedId);
  assert.ok(
    !restored.dismissed.some(({ id }) => id === lastDismissedId),
  );
});

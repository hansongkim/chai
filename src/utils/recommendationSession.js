const MAX_RECOMMENDATION_SLOTS = 3;

export function createRecommendationState(rankedVehicles) {
  return {
    slots: rankedVehicles
      .slice(0, MAX_RECOMMENDATION_SLOTS)
      .map(({ id }) => id),
    dismissed: [],
    pinnedIds: [],
  };
}

export function restoreRecommendationState(savedState, rankedVehicles) {
  const initialState = createRecommendationState(rankedVehicles);
  if (
    !savedState ||
    !Array.isArray(savedState.slots) ||
    savedState.slots.length !== initialState.slots.length ||
    !Array.isArray(savedState.dismissed) ||
    !Array.isArray(savedState.pinnedIds)
  ) {
    return initialState;
  }

  const rankedIds = new Set(rankedVehicles.map(({ id }) => id));
  const dismissedIds = new Set();
  const dismissed = savedState.dismissed.filter((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const { id, slotIndex } = entry;
    if (
      !rankedIds.has(id) ||
      dismissedIds.has(id) ||
      !Number.isInteger(slotIndex) ||
      slotIndex < 0 ||
      slotIndex >= initialState.slots.length
    ) {
      return false;
    }
    dismissedIds.add(id);
    return true;
  });
  const visibleIds = new Set();
  const slots = savedState.slots.map((id) => {
    if (
      id === null ||
      !rankedIds.has(id) ||
      dismissedIds.has(id) ||
      visibleIds.has(id)
    ) {
      return null;
    }
    visibleIds.add(id);
    return id;
  });

  return {
    slots,
    dismissed,
    pinnedIds: [
      ...new Set(
        savedState.pinnedIds.filter(
          (id) => typeof id === "string" && visibleIds.has(id),
        ),
      ),
    ],
  };
}

export function dismissRecommendation(state, slotIndex, rankedVehicles) {
  const vehicleId = state.slots[slotIndex];
  if (
    !vehicleId ||
    state.pinnedIds.includes(vehicleId) ||
    slotIndex < 0 ||
    slotIndex >= state.slots.length
  ) {
    return state;
  }

  const dismissed = [
    ...state.dismissed,
    { id: vehicleId, slotIndex },
  ];
  const dismissedIds = new Set(dismissed.map(({ id }) => id));
  const visibleIds = new Set(
    state.slots.filter((id, index) => id && index !== slotIndex),
  );
  const replacement = rankedVehicles.find(
    ({ id }) => !dismissedIds.has(id) && !visibleIds.has(id),
  );
  const slots = [...state.slots];
  slots[slotIndex] = replacement?.id ?? null;

  return { ...state, slots, dismissed };
}

export function undoRecommendationDismissal(state, slotIndex) {
  if (
    slotIndex < 0 ||
    slotIndex >= state.slots.length ||
    state.slots[slotIndex] !== null ||
    state.dismissed.length === 0
  ) {
    return state;
  }

  const lastDismissal = state.dismissed[state.dismissed.length - 1];
  const slots = [...state.slots];
  slots[slotIndex] = lastDismissal.id;

  return {
    ...state,
    slots,
    dismissed: state.dismissed.slice(0, -1),
  };
}

export function toggleRecommendationPin(state, slotIndex) {
  const vehicleId = state.slots[slotIndex];
  if (!vehicleId) return state;

  const pinnedIds = state.pinnedIds.includes(vehicleId)
    ? state.pinnedIds.filter((id) => id !== vehicleId)
    : [...state.pinnedIds, vehicleId];

  return { ...state, pinnedIds };
}

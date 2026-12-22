/** Delay before hiding the in-page spinner after the last request ends. */
const GRAPHQL_LOADING_HIDE_DELAY_MS = 220;

let hideTimer: ReturnType<typeof setTimeout> | null = null;

const clearHideTimer = () => {
  if (hideTimer !== null) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
};

export const useGraphqlLoading = () => {
  const pendingCount = useState<number>("graphql-loading-pending-count", () => 0);
  const displayLoading = useState<boolean>("graphql-loading-display", () => false);
  const pagePendingCount = useState<number>("page-loading-pending-count", () => 1);
  const buttonLoading = useState<boolean>("app-button-loading", () => false);
  const suppressSpinnerUntilIdle = useState<boolean>(
    "graphql-loading-suppress-until-idle",
    () => false,
  );

  const scheduleHide = () => {
    clearHideTimer();
    if (pendingCount.value !== 0) return;

    if (!import.meta.client) {
      displayLoading.value = false;
      return;
    }

    hideTimer = setTimeout(() => {
      hideTimer = null;
      if (pendingCount.value === 0) {
        displayLoading.value = false;
      }
    }, GRAPHQL_LOADING_HIDE_DELAY_MS);
  };

  const start = () => {
    clearHideTimer();
    if (pendingCount.value === 0) {
      suppressSpinnerUntilIdle.value = buttonLoading.value;
    } else if (buttonLoading.value) {
      suppressSpinnerUntilIdle.value = true;
    }
    pendingCount.value += 1;
    displayLoading.value = true;
  };

  const hideNowIfIdle = () => {
    if (pendingCount.value !== 0) return;
    clearHideTimer();
    displayLoading.value = false;
    suppressSpinnerUntilIdle.value = false;
  };

  const stop = () => {
    pendingCount.value = Math.max(0, pendingCount.value - 1);
    if (pendingCount.value === 0) {
      if (buttonLoading.value || suppressSpinnerUntilIdle.value) {
        hideNowIfIdle();
      } else {
        scheduleHide();
      }
    } else {
      clearHideTimer();
      displayLoading.value = true;
    }
  };

  const reset = () => {
    clearHideTimer();
    pendingCount.value = 0;
    displayLoading.value = false;
    suppressSpinnerUntilIdle.value = false;
  };

  const startPageLoad = () => {
    pagePendingCount.value += 1;
  };

  const finishPageLoad = () => {
    pagePendingCount.value = Math.max(0, pagePendingCount.value - 1);
  };

  const setButtonLoading = (active: boolean) => {
    buttonLoading.value = active;
    if (active && (pendingCount.value > 0 || displayLoading.value)) {
      suppressSpinnerUntilIdle.value = true;
    }
    if (!active) {
      hideNowIfIdle();
    }
  };

  const isPageOverlay = computed(() => pagePendingCount.value > 0);
  const isSpinnerVisible = computed(
    () =>
      displayLoading.value &&
      pagePendingCount.value === 0 &&
      !buttonLoading.value,
  );
  const isLoading = computed(() => displayLoading.value);

  return {
    pendingCount,
    isLoading,
    isPageOverlay,
    isSpinnerVisible,
    start,
    stop,
    reset,
    startPageLoad,
    finishPageLoad,
    setButtonLoading,
  };
};

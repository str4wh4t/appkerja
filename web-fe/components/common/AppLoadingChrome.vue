<script setup lang="ts">
import bookLoadingAnimation from "@/assets/lottie/book-loading.json";

const { isPageOverlay, isSpinnerVisible } = useGraphqlLoading();
</script>

<template>
  <v-overlay
    :model-value="isPageOverlay"
    persistent
    class="align-center justify-center post-login-lottie-overlay"
  >
    <v-sheet rounded="0" class="pa-2 text-center overlay-card overlay-full-width">
      <Vue3Lottie :animationData="bookLoadingAnimation" :height="250" class="pb-6" />
    </v-sheet>
  </v-overlay>
  <div
    v-if="isSpinnerVisible"
    class="app-loading-spinner"
    aria-live="polite"
    aria-label="Loading"
  >
    <v-progress-circular indeterminate color="primary" size="28" width="3" />
  </div>
</template>

<style lang="scss">
.post-login-lottie-overlay .v-overlay__scrim {
  background: rgba(24, 40, 64, 0.38) !important;
}

.overlay-card {
  background: rgba(var(--v-theme-surface), 0.96);
}

.overlay-full-width {
  width: 100vw;
  max-width: 100vw;
}

.app-loading-spinner {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 2400;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  background: rgb(var(--v-theme-surface));
  box-shadow: 0 4px 16px rgba(24, 40, 64, 0.16);
  pointer-events: none;
}
</style>

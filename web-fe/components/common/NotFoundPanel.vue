<script setup lang="ts">
const emit = defineEmits<{
  home: [];
}>();
</script>

<template>
  <div class="not-found">
    <div class="not-found__inner">
      <p class="not-found__code">404</p>
      <h1 class="not-found__title">NOT FOUND</h1>
      <p class="not-found__text">
        This page you are looking for could not be found.
      </p>
      <v-btn
        color="primary"
        variant="flat"
        rounded="pill"
        class="px-4"
        @click="emit('home')"
      >
        Go Back to Home
      </v-btn>
    </div>
  </div>
</template>

<style scoped>
.not-found {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  padding: 32px 20px;
  text-align: center;
}

.not-found__inner {
  width: 100%;
  max-width: 28rem;
}

.not-found__code {
  margin: 0;
  color: rgb(var(--v-theme-primary));
  font-size: clamp(5.5rem, 28vw, 8.5rem);
  font-weight: 700;
  letter-spacing: -0.08em;
  line-height: 0.85;
}

.not-found__title {
  margin: 20px 0 0;
  color: rgb(var(--v-theme-grey200));
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.2;
}

.not-found__text {
  margin: 12px 0 28px;
  color: rgb(var(--v-theme-grey100));
  font-size: 1rem;
  font-weight: 500;
  line-height: 1.5;
}
</style>

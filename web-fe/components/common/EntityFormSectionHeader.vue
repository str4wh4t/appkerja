<script setup lang="ts">
defineProps<{
  title: string;
  hint?: string;
  callout?: boolean;
}>();
</script>

<template>
  <div class="entity-form-section">
    <div class="entity-form-section__divider" aria-hidden="true" />
    <div
      class="entity-form-section__header"
      :class="{ 'entity-form-section__header--callout': callout }"
    >
      <span class="entity-form-section__accent" aria-hidden="true" />
      <div class="entity-form-section__copy">
        <div class="entity-form-section__title">{{ title }}</div>
        <div v-if="$slots.hint || hint" class="entity-form-section__hint">
          <slot name="hint">{{ hint }}</slot>
        </div>
      </div>
      <div v-if="$slots.actions" class="entity-form-section__actions">
        <slot name="actions" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.entity-form-section {
  margin: 0 0 14px;
}

.entity-form-section__divider {
  height: 1px;
  margin-bottom: 14px;
  background: linear-gradient(
    90deg,
    rgba(var(--v-theme-primary), 0.45) 0%,
    rgba(var(--v-theme-on-surface), 0.12) 48%,
    transparent 100%
  );
}

.entity-form-section__header {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.entity-form-section__header--callout {
  background: rgb(var(--v-theme-surface));
  background-image: linear-gradient(
    180deg,
    rgba(var(--v-theme-primary), 0.12) 0%,
    rgba(var(--v-theme-primary), 0.06) 100%
  );
  border: 1px solid rgba(var(--v-theme-primary), 0.28);
  border-radius: 10px;
  padding: 12px 14px;
}

.entity-form-section__header--callout .entity-form-section__title {
  color: rgb(var(--v-theme-on-surface));
}

.entity-form-section__header--callout .entity-form-section__hint {
  color: rgba(var(--v-theme-on-surface), 0.8);
}

.entity-form-section__copy {
  flex: 1;
  min-width: 0;
}

.entity-form-section__actions {
  flex-shrink: 0;
  margin-left: auto;
}

.entity-form-section__accent {
  width: 3px;
  align-self: stretch;
  min-height: 28px;
  border-radius: 999px;
  background: rgb(var(--v-theme-error));
  flex-shrink: 0;
}

.entity-form-section__title {
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1.3;
}

.entity-form-section__hint {
  margin-top: 2px;
  font-size: 0.75rem;
  line-height: 1.35;
  color: rgba(var(--v-theme-on-surface), 0.55);
}
</style>

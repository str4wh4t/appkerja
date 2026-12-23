<script setup lang="ts">
type SummaryItem = {
  label: string;
  value: string;
};

defineProps<{
  item: SummaryItem;
}>();
</script>

<template>
  <div class="delete-record-summary">
    <span class="delete-record-summary__label">{{ item.label }}:</span>
    <span class="delete-record-summary__value">{{ item.value || "—" }}</span>
  </div>
</template>

<style scoped>
.delete-record-summary {
  display: flex;
  align-items: baseline;
  gap: 5px;
  min-width: 0;
  padding: 6px 8px;
  border: 1px solid rgba(var(--v-theme-error), 0.3);
  background: rgba(var(--v-theme-error), 0.08);
}

.delete-record-summary__label {
  flex: 0 0 auto;
  color: rgba(var(--v-theme-on-surface), 0.62);
  font-size: 0.875rem;
  font-weight: 400;
}

.delete-record-summary__value {
  min-width: 0;
  color: rgba(var(--v-theme-on-surface), 0.92);
  font-size: 0.875rem;
  font-weight: 400;
  overflow-wrap: anywhere;
}

@media (max-width: 420px) {
  .delete-record-summary {
    display: block;
  }

  .delete-record-summary__label {
    display: block;
    margin-bottom: 2px;
  }
}
</style>

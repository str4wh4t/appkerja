<script setup lang="ts">
import { computed } from "vue";

export type InfoListItem = {
  label: string;
  value: string;
  success?: boolean;
  cols?: number;
  sm?: number;
  md?: number;
};

export type InfoListSection = {
  title?: string;
  items?: InfoListItem[];
  chips?: string[];
};

const props = withDefaults(
  defineProps<{
    items?: InfoListItem[];
    sections?: InfoListSection[];
    columns?: 1 | 2;
  }>(),
  { columns: 2 },
);

const groups = computed<InfoListSection[]>(() => {
  if (props.sections?.length) return props.sections;
  return [{ items: props.items ?? [] }];
});

const itemCols = computed(() => (props.columns === 1 ? 12 : 6));

const hasCustomWidth = (item: InfoListItem) =>
  item.cols != null || item.sm != null || item.md != null;
</script>

<template>
  <div>
    <section
      v-for="(section, index) in groups"
      :key="section.title || index"
      class="info-list__section"
      :class="{ 'mb-6': index < groups.length - 1 }"
    >
      <h4 v-if="section.title" class="text-subtitle-1 font-weight-bold mb-3">
        {{ section.title }}
      </h4>

      <div v-if="section.chips" class="info-list__item">
        <div class="d-flex flex-wrap ga-2">
          <v-chip
            v-for="(chip, chipIndex) in section.chips"
            :key="`${chip}-${chipIndex}`"
            color="primary"
            variant="tonal"
            size="small"
          >
            {{ chip }}
          </v-chip>
          <div v-if="!section.chips.length" class="info-list__value">—</div>
        </div>
      </div>

      <v-row v-else dense>
        <v-col
          v-for="item in section.items || []"
          :key="`${section.title || 'section'}-${item.label}`"
          :cols="item.cols ?? 12"
          :sm="item.sm ?? (hasCustomWidth(item) ? 12 : itemCols)"
          :md="item.md"
        >
          <div class="info-list__item">
            <div class="info-list__label">{{ item.label }}</div>
            <div class="info-list__value" :class="{ 'text-success': item.success }">
              {{ item.value }}
            </div>
          </div>
        </v-col>
      </v-row>
    </section>
  </div>
</template>

<style scoped>
.info-list__section {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.08);
  padding-top: 16px;
}

.info-list__section:first-of-type {
  border-top: 0;
  padding-top: 0;
}

.info-list__item {
  height: 100%;
  padding: 10px 12px;
  border: thin solid rgba(var(--v-theme-on-surface), 0.08);
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.02);
}

.info-list__label {
  font-size: 0.75rem;
  font-weight: 400;
  letter-spacing: 0;
  text-transform: none;
  color: rgba(var(--v-theme-on-surface), 0.62);
  margin-bottom: 4px;
}

.info-list__value {
  font-size: 0.95rem;
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), 0.92);
  word-break: break-word;
}

.info-list__value.text-success {
  color: rgb(var(--v-theme-success));
}
</style>

<script setup lang="ts">
import UnitInfo from "@/components/units/UnitInfo.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
const trashed = computed(() => route.query.trashed === "1");
</script>

<template>
  <UnitInfo :record-id="recordId" :trashed="trashed" />
</template>

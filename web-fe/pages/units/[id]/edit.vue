<script setup lang="ts">
import UnitForm from "@/components/units/UnitForm.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
</script>

<template>
  <UnitForm mode="edit" :record-id="recordId" />
</template>

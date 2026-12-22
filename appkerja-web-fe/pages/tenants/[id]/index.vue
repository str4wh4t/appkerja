<script setup lang="ts">
import TenantInfo from "@/components/tenants/TenantInfo.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
const trashed = computed(() => route.query.trashed === "1");
</script>

<template>
  <TenantInfo :record-id="recordId" :trashed="trashed" />
</template>

<script setup lang="ts">
import TenantForm from "@/components/tenants/TenantForm.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
</script>

<template>
  <TenantForm mode="edit" :record-id="recordId" />
</template>

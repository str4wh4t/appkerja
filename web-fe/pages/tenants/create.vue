<script setup lang="ts">
import TenantForm from "@/components/tenants/TenantForm.vue";

definePageMeta({ middleware: ["auth"] });
</script>

<template>
  <TenantForm mode="create" />
</template>

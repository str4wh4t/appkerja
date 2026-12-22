<script setup lang="ts">
import UserMoveTenantForm from "@/components/users/UserMoveTenantForm.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
</script>

<template>
  <UserMoveTenantForm :record-id="recordId" />
</template>

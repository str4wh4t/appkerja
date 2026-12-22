<script setup lang="ts">
import RolePermissionsForm from "@/components/roles/RolePermissionsForm.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
</script>

<template>
  <RolePermissionsForm :record-id="recordId" />
</template>

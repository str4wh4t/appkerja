<script setup lang="ts">
import UserForm from "@/components/users/UserForm.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
</script>

<template>
  <UserForm mode="edit" :record-id="recordId" />
</template>

<script setup lang="ts">
import UserInfo from "@/components/users/UserInfo.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
const trashed = computed(() => route.query.trashed === "1");
</script>

<template>
  <UserInfo :record-id="recordId" :trashed="trashed" />
</template>

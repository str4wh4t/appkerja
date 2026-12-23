<script setup lang="ts">
import BlogInfo from "@/components/blogs/BlogInfo.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
const trashed = computed(() => route.query.trashed === "1");
</script>

<template>
  <BlogInfo :record-id="recordId" :trashed="trashed" />
</template>

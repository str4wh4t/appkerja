<script setup lang="ts">
import BlogPostInfo from "@/components/blog-posts/BlogPostInfo.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
const trashed = computed(() => route.query.trashed === "1");
</script>

<template>
  <BlogPostInfo :record-id="recordId" :trashed="trashed" />
</template>

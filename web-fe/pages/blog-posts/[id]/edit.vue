<script setup lang="ts">
import BlogPostForm from "@/components/blog-posts/BlogPostForm.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
</script>

<template>
  <BlogPostForm mode="edit" :record-id="recordId" />
</template>

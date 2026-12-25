<script setup lang="ts">
import BlogPostForm from "@/components/blog-posts/BlogPostForm.vue";

definePageMeta({ middleware: ["auth"] });
</script>

<template>
  <BlogPostForm mode="create" />
</template>

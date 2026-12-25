<script setup lang="ts">
import BlogPostList from "@/components/blog-posts/BlogPostList.vue";

definePageMeta({ middleware: ["auth"] });
</script>

<template>
  <BlogPostList mode="table" />
</template>

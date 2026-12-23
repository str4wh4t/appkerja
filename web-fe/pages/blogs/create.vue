<script setup lang="ts">
import BlogForm from "@/components/blogs/BlogForm.vue";

definePageMeta({ middleware: ["auth"] });
</script>

<template>
  <BlogForm mode="create" />
</template>

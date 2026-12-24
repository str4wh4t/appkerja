<script setup lang="ts">
import BlogList from "@/components/blogs/BlogList.vue";

definePageMeta({ middleware: ["auth"] });
</script>

<template>
  <BlogList mode="table" />
</template>

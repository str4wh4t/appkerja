<script setup lang="ts">
import BlogForm from "@/components/blogs/BlogForm.vue";

definePageMeta({ middleware: ["auth"] });

const route = useRoute();
const recordId = computed(() => String(route.params.id || ""));
</script>

<template>
  <BlogForm mode="edit" :record-id="recordId" />
</template>

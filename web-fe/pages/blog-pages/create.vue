<script setup lang="ts">
import BlogPageForm from '@/components/blog-pages/BlogPageForm.vue';

definePageMeta({ middleware: ['auth'] });
</script>

<template><BlogPageForm mode="create" /></template>

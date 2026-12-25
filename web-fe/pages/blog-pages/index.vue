<script setup lang="ts">
import BlogPageList from '@/components/blog-pages/BlogPageList.vue';

definePageMeta({ middleware: ['auth'] });
</script>

<template><BlogPageList /></template>

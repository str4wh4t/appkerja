<script setup lang="ts">
import BlogPageInfo from '@/components/blog-pages/BlogPageInfo.vue';

definePageMeta({ middleware: ['auth'] });
const route = useRoute();
const recordId = computed(() => String(route.params.id || ''));
const trashed = computed(() => route.query.trashed === '1');
</script>

<template><BlogPageInfo :record-id="recordId" :trashed="trashed" /></template>

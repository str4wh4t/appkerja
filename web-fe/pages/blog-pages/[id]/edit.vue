<script setup lang="ts">
import BlogPageForm from '@/components/blog-pages/BlogPageForm.vue';

definePageMeta({ middleware: ['auth'] });
const route = useRoute();
const recordId = computed(() => String(route.params.id || ''));
</script>

<template><BlogPageForm mode="edit" :record-id="recordId" /></template>

<script setup lang="ts">
import PageForm from '@/components/pages/PageForm.vue';

definePageMeta({ middleware: ['auth'] });
const route = useRoute();
const recordId = computed(() => String(route.params.id || ''));
</script>

<template><PageForm mode="edit" :record-id="recordId" /></template>

<script setup lang="ts">
import PageInfo from '@/components/pages/PageInfo.vue';

definePageMeta({ middleware: ['auth'] });
const route = useRoute();
const recordId = computed(() => String(route.params.id || ''));
const trashed = computed(() => route.query.trashed === '1');
</script>

<template><PageInfo :record-id="recordId" :trashed="trashed" /></template>

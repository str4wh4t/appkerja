<script setup lang="ts">
import PageList from '@/components/pages/PageList.vue';

definePageMeta({ middleware: ['auth'] });
</script>

<template><PageList /></template>

<script setup lang="ts">
import PageForm from '@/components/pages/PageForm.vue';

definePageMeta({ middleware: ['auth'] });
</script>

<template><PageForm mode="create" /></template>

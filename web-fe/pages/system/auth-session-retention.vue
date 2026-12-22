<script setup lang="ts">
definePageMeta({
  middleware: ["auth"],
});

await navigateTo("/system/job-queues", { replace: true });
</script>

<template>
  <div />
</template>

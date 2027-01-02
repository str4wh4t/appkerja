<script setup lang="ts">
definePageMeta({
  layout: "blank",
  middleware: ["guest"],
});
</script>

<template>
  <AuthLoginPageView />
</template>

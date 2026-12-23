<script setup lang="ts">
definePageMeta({
  layout: "blank",
});

const goHome = () => navigateTo("/");
</script>

<template>
  <CommonNotFoundPanel @home="goHome" />
</template>

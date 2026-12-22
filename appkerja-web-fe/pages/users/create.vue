<script setup lang="ts">
import UserForm from "@/components/users/UserForm.vue";

definePageMeta({ middleware: ["auth"] });
</script>

<template>
  <UserForm mode="create" />
</template>

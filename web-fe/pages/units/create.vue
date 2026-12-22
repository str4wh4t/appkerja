<script setup lang="ts">
import UnitForm from "@/components/units/UnitForm.vue";

definePageMeta({ middleware: ["auth"] });
</script>

<template>
  <UnitForm mode="create" />
</template>

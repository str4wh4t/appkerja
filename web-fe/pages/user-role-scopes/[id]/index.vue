<script setup lang="ts">
definePageMeta({
  middleware: ["auth"],
});

const id = Number(useRoute().params.id);
if (Number.isFinite(id) && id > 0) {
  await navigateTo({ path: "/user-role-scopes", query: { view: String(id) } }, { replace: true });
} else {
  await navigateTo("/user-role-scopes", { replace: true });
}
</script>

<template>
  <div />
</template>

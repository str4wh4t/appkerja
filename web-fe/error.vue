<script setup lang="ts">
import { useCustomizerStore } from "@/stores/customizer";

const customizer = useCustomizerStore();

const goHome = () => clearError({ redirect: "/" });
</script>

<template>
  <v-locale-provider :rtl="customizer.setRTLLayout">
    <v-app class="authpage" :class="customizer.actTheme">
      <CommonNotFoundPanel @home="goHome" />
    </v-app>
  </v-locale-provider>
</template>

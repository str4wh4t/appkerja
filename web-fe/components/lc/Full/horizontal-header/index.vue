<script setup lang="ts">
import { ref, watch } from "vue";
import { useCustomizerStore } from "@/stores/customizer";
import { DotsIcon } from "vue-tabler-icons";
import { Icon } from "@iconify/vue";

const customizer = useCustomizerStore();
const priority = ref(customizer.setHorizontalLayout ? 0 : 0);

watch(priority, (newPriority) => {
  priority.value = newPriority;
});
</script>

<template>
  <v-app-bar
    elevation="0"
    :priority="priority"
    height="75"
    class="horizontal-header"
    color="background"
  >
    <div
      :class="
        customizer.boxed
          ? 'maxWidth v-toolbar__content px-lg-0 px-4'
          : 'v-toolbar__content px-6'
      "
    >
      <div class="hidden-md-and-down mt-2 pr-4">
        <LcFullLogo />
      </div>
      <v-btn
        class="hidden-lg-and-up bg-lightsecondary custom-hover-primary"
        icon
        variant="text"
        @click.stop="customizer.SET_SIDEBAR_DRAWER"
        size="small"
      >
        <Icon icon="solar:list-bold-duotone" height="24" width="24" />
      </v-btn>

      <v-spacer class="hidden-sm-and-down" />

      <div class="hidden-md-and-up w-40">
        <LcFullLogo />
      </div>

      <div class="me-sm-4 me-0 d-inline-flex align-center">
        <LcFullVerticalHeaderAppSettingsToolbarButton />
      </div>

      <div class="hidden-sm-and-down me-sm-6 me-4">
        <LcFullVerticalHeaderNotificationDD />
      </div>

      <div class="me-sm-0 me-2">
        <LcFullVerticalHeaderProfileDD />
      </div>

      <v-menu :close-on-content-click="false" class="mobile_popup">
        <template v-slot:activator="{ props }">
          <v-btn
            icon
            class="bg-lightprimary hidden-md-and-up custom-hover-primary"
            flat
            v-bind="props"
            size="small"
          >
            <DotsIcon stroke-width="2" size="24" class="text-primary" />
          </v-btn>
        </template>
        <v-sheet
          rounded="lg"
          elevation="10"
          class="mt-5 dropdown-box px-4 py-6"
        >
          <div class="d-flex justify-space-between align-center ga-3">
            <LcFullVerticalHeaderNotificationDD />
            <LcFullVerticalHeaderProfileDD />
          </div>
        </v-sheet>
      </v-menu>
    </div>
  </v-app-bar>
</template>

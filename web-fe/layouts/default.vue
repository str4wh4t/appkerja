<script setup lang="ts">
import { computed } from "vue";
import { useTheme } from "vuetify";

import { useCustomizerStore } from "@/stores/customizer";
import { BLUE_THEME } from "@/theme/LightTheme";
import { pl, zhHans } from "vuetify/locale";
const customizer = useCustomizerStore();
const runtimeConfig = useRuntimeConfig();
const title = computed(() => String(runtimeConfig.public.appName || "BlackPearl"));
const { isPageOverlay } = useGraphqlLoading();

useHead({
  meta: [{ content: title }],
  titleTemplate: (titleChunk) => {
    const appName = title.value;
    if (!titleChunk || titleChunk === appName) return appName;
    return `${titleChunk} - ${appName}`;
  },
});
</script>

<template>
  <!-----RTL LAYOUT------->
  <v-locale-provider v-if="customizer.setRTLLayout" rtl>
    <v-app
    
      :class="[
        customizer.actTheme,
        customizer.mini_sidebar ? 'mini-sidebar' : '',
        customizer.setHorizontalLayout ? 'horizontalLayout' : 'verticalLayout',
        customizer.setBorderCard ? 'cardBordered' : '',
        isPageOverlay ? 'post-login-overlay-active' : '',
      ]"
    >
      <CommonAppLoadingChrome />
      <!---Customizer location left side--->
      <ClientOnly>
        <v-navigation-drawer
          app
          temporary
          elevation="10"
          location="left"
          v-model="customizer.Customizer_drawer"
          width="320"
          class="left-customizer"
        >
          <LcFullCustomizer />
        </v-navigation-drawer>
        <v-navigation-drawer
          v-model="customizer.appSettingsDrawer"
          app
          temporary
          elevation="10"
          location="right"
          width="360"
          class="app-settings-navigation-drawer"
        >
          <LcFullVerticalHeaderAppSettingsPanel />
        </v-navigation-drawer>
        <LcFullVerticalSidebar v-if="!customizer.setHorizontalLayout" />
        <div :class="customizer.boxed ? 'maxWidth' : 'full-header'">
          <LcFullVerticalHeader v-if="!customizer.setHorizontalLayout" />
        </div>
        <div :class="customizer.boxed ? 'maxWidth' : 'full-header'">
          <LcFullHorizontalHeader v-if="customizer.setHorizontalLayout" />
        </div>
        <LcFullHorizontalSidebar v-if="customizer.setHorizontalLayout" />
      </ClientOnly>
      <v-main>
        <div class="rtl-lyt mb-3 hr-layout">
          <v-container
            fluid
            class="page-wrapper px-sm-5 px-4 pt-12 rounded-xl"
          >
            <div class="">
              <div :class="customizer.boxed ? 'maxWidth' : ''">
                <NuxtPage />
              </div>
            </div>
          </v-container>
        </div>
      </v-main>
    </v-app>
  </v-locale-provider>

  <!-----LTR LAYOUT------->
  <v-locale-provider v-else>
    <v-app
    :theme="customizer.actTheme"
      :class="[
        customizer.actTheme,
        customizer.mini_sidebar ? 'mini-sidebar' : '',
        customizer.setHorizontalLayout ? 'horizontalLayout' : 'verticalLayout',
        customizer.setBorderCard ? 'cardBordered' : '',
        isPageOverlay ? 'post-login-overlay-active' : '',
      ]"
    >
      <CommonAppLoadingChrome />
      <!---Customizer location right side--->
      <ClientOnly>
        <v-navigation-drawer
          app
          temporary
          elevation="10"
          location="right"
          v-model="customizer.Customizer_drawer"
          width="320"
        >
          <LcFullCustomizer />
        </v-navigation-drawer>
        <v-navigation-drawer
          v-model="customizer.appSettingsDrawer"
          app
          temporary
          elevation="10"
          location="right"
          width="360"
          class="app-settings-navigation-drawer"
        >
          <LcFullVerticalHeaderAppSettingsPanel />
        </v-navigation-drawer>
        <LcFullVerticalSidebar v-if="!customizer.setHorizontalLayout" />
        <div :class="customizer.boxed ? 'maxWidth' : 'full-header'">
          <LcFullVerticalHeader v-if="!customizer.setHorizontalLayout" />
        </div>
        <div :class="customizer.boxed ? 'maxWidth' : 'full-header'">
          <LcFullHorizontalHeader v-if="customizer.setHorizontalLayout" />
        </div>
        <LcFullHorizontalSidebar v-if="customizer.setHorizontalLayout" />
      </ClientOnly>
      <v-main>
        <div class="mb-3 hr-layout">
          <v-container
            fluid
            class="page-wrapper px-sm-5 px-4 pt-12 rounded-xl"
          >
            <div class="">
              <div :class="customizer.boxed ? 'maxWidth' : ''">
                <NuxtPage />
              </div>
            </div>
          </v-container>
        </div>
      </v-main>
    </v-app>
  </v-locale-provider>
</template>

<style lang="scss">
/* Single global post-login overlay source (layout-level). */
.post-login-overlay-active .v-navigation-drawer,
.post-login-overlay-active .full-header,
.post-login-overlay-active .v-app-bar,
.post-login-overlay-active .v-main {
  filter: blur(3px);
  /* transition: filter 180ms ease; */
}
</style>

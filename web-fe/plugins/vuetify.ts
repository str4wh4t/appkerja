import { watch } from "vue";
import { createVuetify } from "vuetify";
import "@mdi/font/css/materialdesignicons.css";
import PerfectScrollbar from "vue3-perfect-scrollbar";
import "@/assets/scss/style.scss";
import VueScrollTo from "vue-scrollto";
import { createI18n } from "vue-i18n";
import messages from "@/utils/locales/messages";
import { PAGE_SIZE_OPTIONS } from "@/utils/page-size";
import { BLUE_THEME } from "@/theme/LightTheme";
import {
  DARK_BLUE_THEME,
  DARK_AQUA_THEME,
  DARK_ORANGE_THEME,
  DARK_PURPLE_THEME,
  DARK_GREEN_THEME,
  DARK_CYAN_THEME,
} from "@/theme/DarkTheme";

export default defineNuxtPlugin((nuxtApp) => {
  const vuetify = createVuetify({
    theme: {
      defaultTheme: "BLUE_THEME",
      themes: {
        BLUE_THEME,
        DARK_BLUE_THEME,
        DARK_AQUA_THEME,
        DARK_ORANGE_THEME,
        DARK_PURPLE_THEME,
        DARK_GREEN_THEME,
        DARK_CYAN_THEME,
      },
    },
    defaults: {
      VCard: {
        rounded: "xl",
        elevation: 10,
      },
      VTextField: {
        variant: "outlined",
        density: "comfortable",
        color: "primary",
      },
      VTextarea: {
        variant: "outlined",
        density: "comfortable",
        color: "primary",
      },
      VSelect: {
        variant: "outlined",
        density: "comfortable",
        color: "primary",
      },
      VListItem: {
        minHeight: "45px",
      },
      VTooltip: {
        location: "top",
      },
      VBtn: {
        style: "text-transform: capitalize; letter-spacing:0",
        rounded: "md",
      },
      /** Tighter row/header height; more rows per viewport (see VTable.css density-compact) */
      VDataTable: {
        density: "compact",
        itemsPerPageOptions: PAGE_SIZE_OPTIONS.map((value) => ({
          value,
          title: String(value),
        })),
      },
      VDataTableServer: {
        density: "compact",
        itemsPerPageOptions: PAGE_SIZE_OPTIONS.map((value) => ({
          value,
          title: String(value),
        })),
      },
      VDataTableVirtual: {
        density: "compact",
        itemsPerPageOptions: PAGE_SIZE_OPTIONS.map((value) => ({
          value,
          title: String(value),
        })),
      },
      VTable: {
        density: "compact",
      },
    },
  });

  const i18n = createI18n({
    locale: "en",
    messages,
    silentTranslationWarn: true,
    silentFallbackWarn: true,
  });
  nuxtApp.vueApp.use(vuetify);

  // Nuxt pauses head updates until a page finishes. A cold unknown route
  // shows error.vue before that flush, so the Vuetify theme stylesheet never
  // lands and primary fills stay transparent. Write the stylesheet directly.
  if (import.meta.client) {
    const syncThemeStylesheet = () => {
      const css = vuetify.theme.styles.value;
      const sheets = [
        ...document.querySelectorAll<HTMLStyleElement>(
          "#vuetify-theme-stylesheet",
        ),
      ];
      let sheet = sheets[0];
      if (!sheet) {
        sheet = document.createElement("style");
        sheet.id = "vuetify-theme-stylesheet";
        document.head.appendChild(sheet);
      }
      if (sheet.textContent !== css) {
        sheet.textContent = css;
      }
      for (const extra of sheets.slice(1)) {
        extra.remove();
      }
    };

    syncThemeStylesheet();
    watch(() => vuetify.theme.styles.value, syncThemeStylesheet);
    nuxtApp.hook("app:mounted", syncThemeStylesheet);
  }

  nuxtApp.vueApp.use(PerfectScrollbar);
  nuxtApp.vueApp.use(i18n);
  nuxtApp.vueApp.use(VueScrollTo, {
    duration: 1000,
    easing: "ease",
    offset: -50,
  });
});

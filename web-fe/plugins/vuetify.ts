import { watch } from "vue";
import { createVuetify } from "vuetify";
import "@mdi/font/css/materialdesignicons.css";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";
import PerfectScrollbar from "vue3-perfect-scrollbar";
import VueTablerIcons from "vue-tabler-icons";
//Mock Api data
import "../_mockApis";
import Maska from "maska";
import "vue3-carousel/dist/carousel.css";
import "@/assets/scss/style.scss";
// VLabs Components
import { VTimePicker } from "vuetify/labs/VTimePicker";
import { VTreeview } from "vuetify/labs/VTreeview";
//DragScroll
import { VueDraggableNext } from "vue-draggable-next";

//LightBox
import VueEasyLightbox from "vue-easy-lightbox";
//ScrollTop
import VueScrollTo from "vue-scrollto";

//i18
import { createI18n } from "vue-i18n";
import messages from "@/utils/locales/messages";
import { PAGE_SIZE_OPTIONS } from "@/utils/page-size";
import { BLUE_THEME } from "@/theme/LightTheme";
import { DARK_BLUE_THEME,
  DARK_AQUA_THEME,
  DARK_ORANGE_THEME,
  DARK_PURPLE_THEME,
  DARK_GREEN_THEME,
  DARK_CYAN_THEME, } from "@/theme/DarkTheme";

export default defineNuxtPlugin((nuxtApp) => {
  const vuetify = createVuetify({
    components: {
      ...components,
      draggable: VueDraggableNext,
      VTimePicker,
      VTreeview,
    },
    directives,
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
    messages: messages,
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
  nuxtApp.vueApp.use(VueTablerIcons);
  nuxtApp.vueApp.use(Maska);
  nuxtApp.vueApp.use(i18n);
  nuxtApp.vueApp.use(VueEasyLightbox);
  //ScrollTop Use
  nuxtApp.vueApp.use(VueScrollTo, {
    duration: 1000,
    easing: "ease",
    offset: -50,
  });
});

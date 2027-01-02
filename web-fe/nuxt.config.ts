import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vuetify, { transformAssetUrls } from "vite-plugin-vuetify";
declare const process: { env: Record<string, string | undefined> };

const packageJsonPath = fileURLToPath(new URL("./package.json", import.meta.url));
const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf-8")) as { version: string };

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  // Enable server-side rendering
  ssr: false,

  // TypeScript configuration
  typescript: {
    shim: false,
  },

  css: ["vuetify/styles"],

  // Vuetify build configuration
  build: {
    transpile: ["vuetify"],
  },

  // Modules
  modules: [
    "@pinia/nuxt",
    (_options, nuxt) => {
      nuxt.hooks.hook("vite:extendConfig", (config) => {
        config.plugins?.push(vuetify({ autoImport: true }));
      });
    },
  ],

  vite: {
    vue: {
      template: {
        transformAssetUrls,
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return;
            if (id.includes("vuetify")) return "vendor-vuetify";
            if (id.includes("@tiptap") || id.includes("prosemirror")) return "vendor-editor";
            if (id.includes("@apollo") || id.includes("graphql")) return "vendor-graphql";
            if (id.includes("lottie")) return "vendor-lottie";
            if (id.includes("@fortawesome") || id.includes("@iconify") || id.includes("vue-tabler-icons")) {
              return "vendor-icons";
            }
          },
        },
      },
    },
  },

  $development: {
    runtimeConfig: {
      public: {
        devLoginUsername: process.env.DEV_LOGIN_USERNAME || "",
        devLoginPassword: process.env.DEV_LOGIN_PASSWORD || "",
      },
    },
  },

  runtimeConfig: {
    public: {
      graphqlEndpoint: "",
      ssoLoginUrl: "",
      appName: process.env.APP_NAME || "BlackPearl",
      appUrl: process.env.APP_URL || "http://localhost:8088",
      appVersion: process.env.NUXT_PUBLIC_APP_VERSION || packageJson.version,
      buildCommit:
        process.env.NUXT_PUBLIC_BUILD_COMMIT ||
        process.env.VERCEL_GIT_COMMIT_SHA ||
        "local",
    },
  },

  // Application metadata
  app: {
    head: {
      title: process.env.APP_NAME || "BlackPearl",
    },
  },

  // Nitro configuration
  nitro: {
    serveStatic: true,
  },

  // Dev server handlers
  devServerHandlers: [],

  compatibilityDate: "2024-09-06",
});

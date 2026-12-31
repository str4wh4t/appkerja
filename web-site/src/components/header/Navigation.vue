<script setup lang="ts">
import {
  languages,
  localizePath,
  stripLanguage,
  useTranslations,
  type Language,
} from "../../i18n";
import { computed, ref, onMounted, onUnmounted } from "vue";
import { initTheme, toggleTheme } from "../../scripts/theme";

export type HeaderNavLink = { name: string; url: string };

const props = defineProps<{
  pathname: string;
  lang: Language;
  brandName: string;
  logoUrl: string | null;
  logoHorizontalUrl: string | null;
  logoHorizontalRenditions: Array<{ width: number; height: number; url: string }>;
  navLinks: HeaderNavLink[];
}>();
const logoHorizontalSrcset = computed(() =>
  props.logoHorizontalRenditions
    .filter((item) => item.url && item.width > 0)
    .map((item) => `${item.url} ${item.width}w`)
    .join(", "),
);
const t = useTranslations(props.lang);
const home = localizePath(props.lang, "/");
// Highlight any "0" in the logo text (e.g. a name like "r0ot").
const brandParts = props.brandName.split(/(0)/).filter(Boolean);
const otherLanguage = languages.find((value) => value !== props.lang)!;
const currentPath = ref(props.pathname);
const otherLanguageUrl = computed(() =>
  localizePath(otherLanguage, stripLanguage(currentPath.value)),
);
const isDark = ref(false);
const isAtTop = ref(true);
const menuOpen = ref(false);
const withTrailingSlash = (path: string) =>
  path.endsWith("/") ? path : `${path}/`;
const active = (url: string) => {
  const path = withTrailingSlash(currentPath.value);
  const target = withTrailingSlash(url);
  return target === home ? path === home : path.startsWith(target);
};
const handleScroll = () => {
  isAtTop.value = window.scrollY < 48;
};
const toggle = () => {
  isDark.value = toggleTheme() === "dark";
};
const handleKey = (event: KeyboardEvent) => {
  if (event.key === "Escape") menuOpen.value = false;
};
onMounted(() => {
  currentPath.value = window.location.pathname;
  isDark.value = initTheme() === "dark";
  handleScroll();
  window.addEventListener("scroll", handleScroll, { passive: true });
  window.addEventListener("keydown", handleKey);
});
onUnmounted(() => {
  window.removeEventListener("scroll", handleScroll);
  window.removeEventListener("keydown", handleKey);
});
</script>

<template>
  <header
    class="nav-header"
    :class="{ scrolled: !isAtTop, 'menu-open': menuOpen }"
  >
    <div class="nav-inner shell">
      <a
        :href="home"
        class="brand"
        :aria-label="t('nav.brandHome', { site: brandName })"
        ><img v-if="logoHorizontalUrl" class="brand-logo brand-logo--horizontal" :src="logoHorizontalUrl" :srcset="logoHorizontalSrcset || undefined" sizes="144px" :alt="brandName" width="144" height="36" /><img v-else-if="logoUrl" class="brand-logo" :src="logoUrl" :alt="brandName" width="48" height="48" /><template v-else v-for="(part, index) in brandParts" :key="index"
          ><span v-if="part === '0'" class="brand-zero">0</span
          ><template v-else>{{ part }}</template></template
        ></a
      >
      <nav
        :aria-label="t('nav.main')"
        :class="{ expanded: menuOpen }"
        id="main-navigation"
      >
        <a
          v-for="item in navLinks"
          :key="item.url"
          :href="item.url"
          :aria-current="active(item.url) ? 'page' : undefined"
          :class="{ active: active(item.url) }"
        >
          {{ item.name }}
        </a>
      </nav>
      <div class="nav-actions">
        <a
          class="icon-button language-switch"
          :href="otherLanguageUrl"
          :hreflang="otherLanguage"
          :lang="otherLanguage"
          :aria-label="`${otherLanguage.toUpperCase()} · ${t('nav.language')}`"
          :title="t('nav.language')"
          >{{ otherLanguage.toUpperCase() }}</a
        >
        <button
          class="icon-button"
          @click="toggle"
          :aria-label="isDark ? t('nav.light') : t('nav.dark')"
          :title="t('nav.theme')"
        >
          <span
            :class="isDark ? 'icon-[lucide--moon]' : 'icon-[lucide--sun]'"
          ></span>
        </button>
        <button
          class="icon-button menu-toggle"
          @click="menuOpen = !menuOpen"
          :aria-expanded="menuOpen"
          aria-controls="main-navigation"
          :aria-label="menuOpen ? t('nav.closeMenu') : t('nav.openMenu')"
        >
          <span
            :class="menuOpen ? 'icon-[lucide--x]' : 'icon-[lucide--menu]'"
          ></span>
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.nav-header {
  position: fixed;
  inset: 0 0 auto;
  height: 60px;
  z-index: 40;
  background: var(--nav-bg);
  border-bottom: 1px solid var(--nav-line);
  color: var(--nav-text);
  transition: box-shadow 0.25s;
}
.nav-header.scrolled,
.nav-header.menu-open {
  box-shadow: 0 1px 8px #00000012;
}
.nav-inner {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 16px;
  height: 100%;
  width: 100%;
}
.brand {
  display: flex;
  align-items: center;
  grid-column: 1;
  justify-self: start;
  font-size: 19px;
  font-weight: 600;
  white-space: nowrap;
}
.brand-logo { width: 32px; height: 32px; flex: 0 0 auto; object-fit: contain; border-radius: 4px; }
.brand-logo--horizontal { width: auto; height: 36px; max-width: 144px; border-radius: 0; }
nav {
  grid-column: 2;
  display: flex;
  align-self: stretch;
  gap: 26px;
}
nav a {
  display: flex;
  align-items: center;
  gap: 7px;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
  font-size: 15px;
  color: var(--nav-muted);
}
nav a:hover {
  color: var(--nav-text);
}
nav a.active {
  color: var(--nav-text);
  border-bottom-color: #ee7c2d;
}
.nav-actions {
  grid-column: 3;
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 6px;
}
.icon-button {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--nav-muted);
  font-size: 18px;
}
.icon-button:hover {
  color: var(--nav-text);
  border-color: var(--nav-line);
}
.language-switch {
  font-size: 13px;
  font-weight: 600;
}
.menu-toggle {
  display: none;
}
@media (max-width: 990px) {
  nav {
    gap: 18px;
  }
}
@media (max-width: 760px) {
  .nav-header {
    height: 56px;
  }
  .nav-actions {
    gap: 2px;
  }
  .menu-toggle {
    display: grid;
  }
  nav {
    display: none;
  }
  nav.expanded {
    display: flex;
    flex-direction: column;
    gap: 0;
    position: absolute;
    inset: 56px 0 auto;
    padding: 6px 16px 10px;
    border-bottom: 1px solid var(--nav-line);
    background: var(--nav-bg);
  }
  nav.expanded a {
    padding: 12px 0;
    border-bottom: 1px solid var(--nav-line);
    margin: 0;
  }
  nav.expanded a:last-child {
    border-bottom: 0;
  }
  nav.expanded a.active {
    color: var(--nav-text);
  }
}
</style>

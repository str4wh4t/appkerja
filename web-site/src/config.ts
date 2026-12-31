import settings from "./site.config.json" with { type: "json" };
import {
  localizePath,
  locales,
  ogLocales,
  translate,
  type Language,
  type TranslationKey,
} from "./i18n";
import { cmsPagePublicPath, type PublicCmsNavItem } from "./lib/public-cms-nav";

// Configure identity in site.config.json; edit copy in i18n/*.json.
export function getSiteInfo(lang: Language) {
  return {
    title: settings.site.name,
    titleSuffix: translate(lang, "site.titleSuffix"),
    language: lang,
    locale: ogLocales[lang],
    dateLocale: locales[lang],
    favicon: settings.site.favicon,
    description: translate(lang, "site.description"),
    keywords: settings.site.keywords[lang],
    // SITE comes from astro.config.mjs and is shared by all generated metadata.
    url: import.meta.env.SITE,
  };
}

export function buildHeaderNavLinks(lang: Language, cmsPages: PublicCmsNavItem[] = []) {
  const localized = (path: string) =>
    path === "/blog/posts/" ? path : localizePath(lang, path);
  const home = {
    name: translate(lang, "nav.home"),
    url: localized("/"),
  };
  const cms = [...cmsPages]
    .sort((a, b) => a.navigationOrder - b.navigationOrder || a.title.localeCompare(b.title))
    .map((item) => ({
      name: item.title,
      url: localized(cmsPagePublicPath(item.path)),
    }));
  const blog = {
    name: translate(lang, "nav.blogs"),
    url: "/blog/posts/",
  };
  const contact = {
    name: translate(lang, "nav.contact"),
    url: localized("/contact/"),
  };
  return [home, ...cms, blog, contact];
}

export function getHeaderConfig(lang: Language, cmsPages: PublicCmsNavItem[] = []) {
  return {
    title: settings.site.logoText,
    navLinks: buildHeaderNavLinks(lang, cmsPages),
  };
}

export function getPersonalInfo(lang: Language) {
  return {
    name: settings.author.name[lang],
    englishName: settings.author.handle,
    role: translate(lang, "author.role"),
    github: settings.author.github,
    socialLinks: settings.socialLinks.map(({ name, label, icon, url }) => ({
      name: label ? translate(lang, label as TranslationKey) : name,
      icon,
      url:
        url === "$author.github"
          ? settings.author.github
          : localizePath(lang, url),
    })),
  };
}

import type { APIRoute } from "astro";
import { getPersonalInfo, getSiteInfo } from "../config";
import { categoryLabel } from "../data/post-options";
import { languages, localizePath, translate } from "../i18n";
import { cmsPagePublicPath, getPublicCmsNavigation } from "../lib/public-cms-nav";
import { getPostId, getPosts } from "../lib/posts";

// Plain-text site summary for AI search engines (https://llmstxt.org).
export const GET: APIRoute = async ({ site }) => {
  const url = (path: string) => new URL(path, site).href;
  const siteInfo = getSiteInfo("en");
  let cmsNav: Awaited<ReturnType<typeof getPublicCmsNavigation>> = [];
  try {
    cmsNav = await getPublicCmsNavigation();
  } catch {
    cmsNav = [];
  }
  const sections = await Promise.all(
    languages.map(async (lang) => {
      const posts = (await getPosts(lang)).map(
        (post) =>
          `- [${post.data.title}](${url(localizePath(lang, `/posts/${getPostId(post)}/`))}): ${categoryLabel(lang, post.data.category)}. ${post.data.description}`,
      );
      const cmsLinks = [...cmsNav]
        .sort((a, b) => a.navigationOrder - b.navigationOrder || a.title.localeCompare(b.title))
        .map((item) => `- [${item.title}](${url(localizePath(lang, cmsPagePublicPath(item.path)))})`);
      return [
        `## ${translate(lang, "nav.posts")} (${lang})`,
        "",
        ...posts,
        "",
        ...cmsLinks,
        `- [${translate(lang, "nav.projects")}](${url(localizePath(lang, "/projects/"))}): ${translate(lang, "meta.projectsDescription")}`,
        `- [RSS](${url(localizePath(lang, "/rss.xml"))})`,
      ].join("\n");
    }),
  );
  const body = [
    `# ${siteInfo.title}`,
    "",
    `> ${siteInfo.description} ${translate("es", "site.description")}`,
    "",
    `${getPersonalInfo("en").name} · ${getPersonalInfo("en").role} · ${getPersonalInfo("en").github}`,
    "",
    sections.join("\n\n"),
    "",
  ].join("\n");
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};

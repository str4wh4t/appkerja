import { defineMiddleware } from "astro:middleware";

const cmsPageRewrite = (pathname: string) => {
  const localized = pathname.match(/^\/(en|es)\/page\/.+/);
  if (localized) {
    const prefix = localized[1];
    return `/${prefix}/page/`;
  }
  if (/^\/page\/.+/.test(pathname)) return "/page/";
  return null;
};

const authorPageRewrite = (pathname: string) => {
  const localized = pathname.match(/^\/(en|es)\/author\/[^/]+\/?$/);
  if (localized) {
    return `/${localized[1]}/author/`;
  }
  if (/^\/author\/[^/]+\/?$/.test(pathname)) return "/author/";
  return null;
};

export const onRequest = defineMiddleware((context, next) => {
  if (/^\/blog\/posts\/[^/]+\/?$/.test(context.url.pathname)) {
    return context.rewrite("/blog/posts/");
  }
  const cmsTarget = cmsPageRewrite(context.url.pathname);
  if (cmsTarget) return context.rewrite(cmsTarget);
  const authorTarget = authorPageRewrite(context.url.pathname);
  if (authorTarget) return context.rewrite(authorTarget);
  return next();
});

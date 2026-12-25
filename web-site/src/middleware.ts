import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware((context, next) => {
  if (/^\/blog\/posts\/[^/]+\/?$/.test(context.url.pathname)) {
    return context.rewrite("/blog/posts/");
  }
  return next();
});

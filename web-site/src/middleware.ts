import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware((context, next) => {
  if (/^\/blogs\/[^/]+\/?$/.test(context.url.pathname)) {
    return context.rewrite("/blogs/");
  }
  return next();
});

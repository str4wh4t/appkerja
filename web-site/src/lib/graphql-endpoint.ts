export function getGraphqlEndpoint(): string | null {
  const endpoint =
    (typeof process !== "undefined" && process.env.GRAPHQL_INTERNAL_ENDPOINT) ||
    import.meta.env.PUBLIC_GRAPHQL_ENDPOINT;
  return endpoint ? String(endpoint) : null;
}

export function getPublicTenantCode(): string {
  return import.meta.env.PUBLIC_BLOG_TENANT_CODE || "default";
}
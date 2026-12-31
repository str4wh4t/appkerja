import { getGraphqlEndpoint, getPublicTenantCode } from "./graphql-endpoint";

export type PublicCmsNavItem = {
  id: string;
  title: string;
  path: string;
  navigationOrder: number;
};

/** BE path `/about` → public site path `/page/about/` */
export function cmsPagePublicPath(bePath: string): string {
  const segments = String(bePath || "")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "")
    .split("/")
    .filter(Boolean);
  if (!segments.length) return "/page/";
  return `/page/${segments.join("/")}/`;
}

export async function getPublicCmsNavigation(): Promise<PublicCmsNavItem[]> {
  const endpoint = getGraphqlEndpoint();
  const tenantCode = getPublicTenantCode();
  if (!endpoint) return [];

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: `query PublicBlogPageNavigation($tenantCode: String!) {
        blogPagesFindPublicPublishedNavigation(tenantCode: $tenantCode) {
          id title path navigationOrder
        }
      }`,
      variables: { tenantCode },
    }),
  });
  if (!response.ok) throw new Error(`CMS navigation request failed (${response.status})`);
  const result = await response.json();
  if (result.errors?.length) throw new Error("CMS navigation request failed");
  return (result.data?.blogPagesFindPublicPublishedNavigation as PublicCmsNavItem[] | undefined) ?? [];
}
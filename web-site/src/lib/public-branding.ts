export type PublicTenantBranding = {
  tenantCode: string;
  siteName: string;
  siteDescription: string | null;
  logoUrl: string | null;
  faviconRenditions: { size: number; url: string }[];
  socialProfiles: { platform: string; url: string }[];
};

export async function getPublicBranding(): Promise<PublicTenantBranding | null> {
  const endpoint = process.env.GRAPHQL_INTERNAL_ENDPOINT || import.meta.env.PUBLIC_GRAPHQL_ENDPOINT;
  const tenantCode = import.meta.env.PUBLIC_BLOG_TENANT_CODE || "default";
  if (!endpoint) return null;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: `query PublicTenantBranding($tenantCode: String!) {
        tenantsFindPublicBranding(tenantCode: $tenantCode) {
          tenantCode siteName siteDescription logoUrl
          faviconRenditions { size url }
          socialProfiles { platform url }
        }
      }`,
      variables: { tenantCode },
    }),
  });
  if (!response.ok) throw new Error(`Tenant branding request failed (${response.status})`);
  const result = await response.json();
  if (result.errors?.length) throw new Error("Tenant branding request failed");
  return (result.data?.tenantsFindPublicBranding as PublicTenantBranding | null) ?? null;
}

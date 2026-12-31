import { getGraphqlEndpoint, getPublicTenantCode } from "./graphql-endpoint";

export type PublicTenantBranding = {
  tenantCode: string;
  siteName: string;
  siteDescription: string | null;
  logoUrl: string | null;
  faviconRenditions: { size: number; url: string }[];
  logoHorizontalUrl: string | null;
  logoHorizontalRenditions: { width: number; height: number; url: string }[];
  socialProfiles: { platform: string; url: string }[];
  publicContactPhone: string | null;
  publicContactEmail: string | null;
  publicContactAddress: string | null;
};

export async function getPublicBranding(): Promise<PublicTenantBranding | null> {
  const endpoint = getGraphqlEndpoint();
  const tenantCode = getPublicTenantCode();
  if (!endpoint) return null;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query: `query PublicTenantBranding($tenantCode: String!) {
        tenantsFindPublicBranding(tenantCode: $tenantCode) {
          tenantCode siteName siteDescription logoUrl
          faviconRenditions { size url }
          logoHorizontalUrl
          logoHorizontalRenditions { width height url }
          socialProfiles { platform url }
          publicContactPhone publicContactEmail publicContactAddress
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

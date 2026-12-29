export const TENANT_BRAND_LOGO_QUEUE = 'tenant-brand-logo-generate';
export const TENANT_BRAND_LOGO_GENERATE_CONCURRENCY = 2;
export const TENANT_BRAND_LOGO_FAVICON_SIZES = [16, 32, 48, 180, 192, 512] as const;
export const TENANT_BRAND_LOGO_PNG_QUALITY = 75;

export type TenantBrandLogoGenerateJobData = {
  tenantId: string;
  tempFilePath: string;
};

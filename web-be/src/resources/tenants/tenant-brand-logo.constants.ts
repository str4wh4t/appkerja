export const TENANT_BRAND_LOGO_QUEUE = 'tenant-brand-logo-generate';
export const TENANT_BRAND_LOGO_GENERATE_CONCURRENCY = 2;
export const TENANT_BRAND_LOGO_FAVICON_SIZES = [16, 32, 48, 180, 192, 512] as const;
export const TENANT_BRAND_LOGO_HORIZONTAL_WIDTH = 1200;
export const TENANT_BRAND_LOGO_HORIZONTAL_HEIGHT = 300;
export const TENANT_BRAND_LOGO_HORIZONTAL_SIZES = [
  { width: 320, height: 80 },
  { width: 640, height: 160 },
  { width: 960, height: 240 },
  { width: 1200, height: 300 },
] as const;

export type TenantBrandLogoGenerateJobData = {
  tenantId: string;
  tempFilePath: string;
  variant?: 'square' | 'horizontal';
};

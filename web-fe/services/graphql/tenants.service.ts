import { gql } from "@apollo/client/core";
import { gqlMutation, gqlQuery } from "./client";
import { gqlMultipartMutate } from "./multipart-mutate";

export type TenantRow = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  siteName?: string | null;
  siteDescription?: string | null;
  logoUrl?: string | null;
  faviconRenditions: Array<{ size: number; url: string }>;
  logoHorizontalUrl?: string | null;
  logoHorizontalRenditions: Array<{ width: number; height: number; url: string }>;
  siteInstagramHandle?: string | null;
  siteXHandle?: string | null;
  siteFacebookHandle?: string | null;
  siteYouTubeHandle?: string | null;
  siteTikTokHandle?: string | null;
  publicContactPhone?: string | null;
  publicContactEmail?: string | null;
  publicContactAddress?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
};

type TenantsListResponse = {
  tenantsFindAll: TenantRow[];
};

type TenantsListVariables = {
  isDeleted?: boolean;
};

const TENANTS_FIND_ALL = gql`
  query TenantsFindAll($isDeleted: Boolean) {
    tenantsFindAll(isDeleted: $isDeleted) {
      id
      code
      name
      description
      siteName siteDescription logoUrl faviconRenditions { size url }
      logoHorizontalUrl logoHorizontalRenditions { width height url }
      siteInstagramHandle siteXHandle siteFacebookHandle siteYouTubeHandle siteTikTokHandle
      publicContactPhone publicContactEmail publicContactAddress
      createdAt
      updatedAt
      deletedAt
    }
  }
`;

type TenantOneResponse = {
  tenantsFindOne: TenantRow | null;
};

type TenantOneVariables = {
  id: string;
  isDeleted?: boolean;
};

const TENANT_ONE_QUERY = gql`
  query TenantsFindOne($id: ID!, $isDeleted: Boolean) {
    tenantsFindOne(id: $id, isDeleted: $isDeleted) {
      id
      code
      name
      description
      siteName siteDescription logoUrl faviconRenditions { size url }
      logoHorizontalUrl logoHorizontalRenditions { width height url }
      siteInstagramHandle siteXHandle siteFacebookHandle siteYouTubeHandle siteTikTokHandle
      publicContactPhone publicContactEmail publicContactAddress
      createdAt
      updatedAt
      deletedAt
      users {
        id
      }
    }
  }
`;

type TenantCreateResponse = {
  tenantsCreate: TenantRow | null;
};

type TenantCreateVariables = {
  tenantCreateInput: {
    code: string;
    name: string;
    description?: string | null;
    siteName?: string | null;
    siteDescription?: string | null;
    siteInstagramHandle?: string | null;
    siteXHandle?: string | null;
    siteFacebookHandle?: string | null;
    siteYouTubeHandle?: string | null;
    siteTikTokHandle?: string | null;
  };
};

const TENANT_CREATE_MUTATION = gql`
  mutation TenantsCreate($tenantCreateInput: TenantCreateInput!) {
    tenantsCreate(tenantCreateInput: $tenantCreateInput) {
      id
      code
      name
    }
  }
`;

type TenantUpdateResponse = {
  tenantsUpdate: TenantRow | null;
};

type TenantUpdateVariables = {
  id: string;
  tenantUpdateInput: {
    name?: string;
    description?: string | null;
    siteName?: string | null;
    siteDescription?: string | null;
    siteInstagramHandle?: string | null;
    siteXHandle?: string | null;
    siteFacebookHandle?: string | null;
    siteYouTubeHandle?: string | null;
    siteTikTokHandle?: string | null;
    publicContactPhone?: string | null;
    publicContactEmail?: string | null;
    publicContactAddress?: string | null;
  };
};

const TENANT_UPDATE_MUTATION = gql`
  mutation TenantsUpdate($id: ID!, $tenantUpdateInput: TenantUpdateInput!) {
    tenantsUpdate(id: $id, tenantUpdateInput: $tenantUpdateInput) {
      id
      code
      name
    }
  }
`;

type TenantDeleteResponse = {
  tenantsDelete: boolean;
};

type TenantDeleteVariables = {
  tenantDeleteInput: { id: string };
};

const TENANT_DELETE_MUTATION = gql`
  mutation TenantsDelete($tenantDeleteInput: TenantDeleteInput!) {
    tenantsDelete(tenantDeleteInput: $tenantDeleteInput)
  }
`;

type TenantRestoreResponse = {
  tenantsRestore: TenantRow | null;
};

type TenantRestoreVariables = {
  tenantRestoreInput: { id: string };
};

const TENANT_RESTORE_MUTATION = gql`
  mutation TenantsRestore($tenantRestoreInput: TenantRestoreInput!) {
    tenantsRestore(tenantRestoreInput: $tenantRestoreInput) {
      id
      code
      name
    }
  }
`;

type TenantForceDeleteResponse = {
  tenantsForceDelete: boolean;
};

type TenantForceDeleteVariables = {
  id: string;
};

const TENANT_FORCE_DELETE_MUTATION = gql`
  mutation TenantsForceDelete($id: ID!) {
    tenantsForceDelete(id: $id)
  }
`;

export const getTenantsFindAll = async (isDeleted = false) => {
  return gqlQuery<TenantsListResponse, TenantsListVariables>(TENANTS_FIND_ALL, {
    isDeleted,
  });
};

export type PublicTenantBranding = {
  tenantCode: string;
  siteName: string;
  siteDescription?: string | null;
  logoUrl?: string | null;
  faviconRenditions: Array<{ size: number; url: string }>;
  logoHorizontalUrl?: string | null;
  logoHorizontalRenditions: Array<{ width: number; height: number; url: string }>;
  socialProfiles: Array<{ platform: "Instagram" | "X" | "Facebook" | "YouTube" | "TikTok"; url: string }>;
};

const TENANT_PUBLIC_BRANDING = gql`
  query TenantsFindPublicBranding($tenantCode: String!) {
    tenantsFindPublicBranding(tenantCode: $tenantCode) {
      tenantCode siteName siteDescription logoUrl faviconRenditions { size url }
      logoHorizontalUrl logoHorizontalRenditions { width height url }
      socialProfiles { platform url }
    }
  }
`;

export const getTenantPublicBranding = (tenantCode: string) =>
  gqlQuery<{ tenantsFindPublicBranding: PublicTenantBranding | null }>(TENANT_PUBLIC_BRANDING, { tenantCode });

export const getTenantById = async (id: string, isDeleted = false) => {
  return gqlQuery<TenantOneResponse, TenantOneVariables>(TENANT_ONE_QUERY, {
    id,
    isDeleted,
  });
};

export const createTenant = async (input: TenantCreateVariables["tenantCreateInput"]) => {
  return gqlMutation<TenantCreateResponse, TenantCreateVariables>(TENANT_CREATE_MUTATION, {
    tenantCreateInput: input,
  });
};

export const updateTenantById = async (
  id: string,
  input: TenantUpdateVariables["tenantUpdateInput"],
) => {
  return gqlMutation<TenantUpdateResponse, TenantUpdateVariables>(TENANT_UPDATE_MUTATION, {
    id,
    tenantUpdateInput: input,
  });
};

const TENANT_BRAND_LOGO_UPLOAD = gql`
  mutation TenantsBrandLogoUpload($id: ID!, $file: Upload!) {
    tenantsBrandLogoUpload(id: $id, file: $file) {
      id
      logoUrl
      faviconRenditions { size url }
    }
  }
`;

export const uploadTenantBrandLogo = (endpoint: string, accessToken: string | null, id: string, file: File) =>
  gqlMultipartMutate<{ tenantsBrandLogoUpload: { id: string; logoUrl: string | null; faviconRenditions: Array<{ size: number; url: string }> } | null }>({
    endpoint,
    accessToken,
    query: TENANT_BRAND_LOGO_UPLOAD,
    variables: { id, file: null },
    file,
    fileMapPath: "variables.file",
  });

const TENANT_BRAND_LOGO_DELETE = gql`
  mutation TenantsBrandLogoDelete($id: ID!) {
    tenantsBrandLogoDelete(id: $id) {
      id
      logoUrl
      faviconRenditions { size url }
    }
  }
`;

export const deleteTenantBrandLogo = (id: string) =>
  gqlMutation<{
    tenantsBrandLogoDelete: {
      id: string;
      logoUrl: string | null;
      faviconRenditions: Array<{ size: number; url: string }>;
    } | null;
  }>(TENANT_BRAND_LOGO_DELETE, { id });

const TENANT_BRAND_LOGO_HORIZONTAL_UPLOAD = gql`
  mutation TenantsBrandLogoHorizontalUpload($id: ID!, $file: Upload!) {
    tenantsBrandLogoHorizontalUpload(id: $id, file: $file) {
      id
      logoHorizontalUrl
      logoHorizontalRenditions { width height url }
    }
  }
`;

export const uploadTenantBrandLogoHorizontal = (endpoint: string, accessToken: string | null, id: string, file: File) =>
  gqlMultipartMutate<{ tenantsBrandLogoHorizontalUpload: { id: string; logoHorizontalUrl: string | null; logoHorizontalRenditions: Array<{ width: number; height: number; url: string }> } | null }>({
    endpoint,
    accessToken,
    query: TENANT_BRAND_LOGO_HORIZONTAL_UPLOAD,
    variables: { id, file: null },
    file,
    fileMapPath: "variables.file",
  });

const TENANT_BRAND_LOGO_HORIZONTAL_DELETE = gql`
  mutation TenantsBrandLogoHorizontalDelete($id: ID!) {
    tenantsBrandLogoHorizontalDelete(id: $id) {
      id
      logoHorizontalUrl
      logoHorizontalRenditions { width height url }
    }
  }
`;

export const deleteTenantBrandLogoHorizontal = (id: string) =>
  gqlMutation<{
    tenantsBrandLogoHorizontalDelete: {
      id: string;
      logoHorizontalUrl: string | null;
      logoHorizontalRenditions: Array<{ width: number; height: number; url: string }>;
    } | null;
  }>(TENANT_BRAND_LOGO_HORIZONTAL_DELETE, { id });

export const deleteTenantById = async (id: string) => {
  return gqlMutation<TenantDeleteResponse, TenantDeleteVariables>(TENANT_DELETE_MUTATION, {
    tenantDeleteInput: { id },
  });
};

export const restoreTenantById = async (id: string) => {
  return gqlMutation<TenantRestoreResponse, TenantRestoreVariables>(TENANT_RESTORE_MUTATION, {
    tenantRestoreInput: { id },
  });
};

export const forceDeleteTenantById = async (id: string) => {
  return gqlMutation<TenantForceDeleteResponse, TenantForceDeleteVariables>(
    TENANT_FORCE_DELETE_MUTATION,
    { id },
  );
};

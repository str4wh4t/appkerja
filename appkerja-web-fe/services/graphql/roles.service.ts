import { gql } from "@apollo/client/core";
import { gqlMutation, gqlQuery } from "./client";

type RoleListResponse = {
  rolesFindAll: Array<{
    id: number;
    code: string;
    name: string;
    description?: string | null;
    isActive: boolean;
  }>;
};

type RoleDetailResponse = {
  rolesFindOne: {
    id: number;
    code: string;
    name: string;
    description?: string | null;
    isActive: boolean;
    permissions: Array<{ id: number; code: string }>;
  } | null;
};

type RoleDetailVariables = {
  id: number;
};

type AssignPermissionsResponse = {
  rolesAssignPermissions: {
    id: number;
    code: string;
    permissions: Array<{ id: number }>;
  } | null;
};

type AssignPermissionsAllTenantsResponse = {
  rolesAssignPermissionsForAllTenants: {
    id: number;
    code: string;
    permissions: Array<{ id: number }>;
  } | null;
};

type AssignPermissionsVariables = {
  roleAssignPermissionsInput: {
    roleId: number;
    permissionIds: number[];
  };
};

type ExportPermissionsResponse = {
  rolesExportPermissions: string;
};

type ImportPermissionsResponse = {
  rolesImportPermissions: boolean;
};

type ImportPermissionsVariables = {
  payload: string;
};

type ExportRolePermissionsResponse = {
  rolesExportRolePermissions: string;
};

type ExportRolePermissionsVariables = {
  roleId: number;
};

type ImportRolePermissionsResponse = {
  rolesImportRolePermissions: boolean;
};

type ImportRolePermissionsVariables = {
  roleId: number;
  payload: string;
};

const ROLES_QUERY = gql`
  query RolesFindAll {
    rolesFindAll {
      id
      code
      name
      description
      isActive
    }
  }
`;

const ROLE_ONE_QUERY = gql`
  query RolesFindOne($id: Int!) {
    rolesFindOne(id: $id) {
      id
      code
      name
      description
      isActive
      permissions {
        id
        code
      }
    }
  }
`;

const ROLES_ASSIGN_PERMISSIONS_MUTATION = gql`
  mutation RolesAssignPermissions($roleAssignPermissionsInput: RoleAssignPermissionsInput!) {
    rolesAssignPermissions(roleAssignPermissionsInput: $roleAssignPermissionsInput) {
      id
      code
      permissions {
        id
      }
    }
  }
`;

const ROLES_ASSIGN_PERMISSIONS_ALL_TENANTS_MUTATION = gql`
  mutation RolesAssignPermissionsForAllTenants(
    $roleAssignPermissionsInput: RoleAssignPermissionsInput!
  ) {
    rolesAssignPermissionsForAllTenants(
      roleAssignPermissionsInput: $roleAssignPermissionsInput
    ) {
      id
      code
      permissions {
        id
      }
    }
  }
`;

const ROLES_EXPORT_PERMISSIONS_QUERY = gql`
  query RolesExportPermissions {
    rolesExportPermissions
  }
`;

const ROLES_IMPORT_PERMISSIONS_MUTATION = gql`
  mutation RolesImportPermissions($payload: String!) {
    rolesImportPermissions(payload: $payload)
  }
`;

const ROLES_EXPORT_ROLE_PERMISSIONS_QUERY = gql`
  query RolesExportRolePermissions($roleId: Int!) {
    rolesExportRolePermissions(roleId: $roleId)
  }
`;

const ROLES_IMPORT_ROLE_PERMISSIONS_MUTATION = gql`
  mutation RolesImportRolePermissions($roleId: Int!, $payload: String!) {
    rolesImportRolePermissions(roleId: $roleId, payload: $payload)
  }
`;

export const getRoles = async () => {
  return gqlQuery<RoleListResponse>(ROLES_QUERY);
};

export const getRoleById = async (id: number) => {
  return gqlQuery<RoleDetailResponse, RoleDetailVariables>(ROLE_ONE_QUERY, { id });
};

export const assignRolePermissions = async (roleId: number, permissionIds: number[]) => {
  return gqlMutation<AssignPermissionsResponse, AssignPermissionsVariables>(
    ROLES_ASSIGN_PERMISSIONS_MUTATION,
    {
      roleAssignPermissionsInput: {
        roleId,
        permissionIds,
      },
    },
  );
};

export const assignRolePermissionsForAllTenants = async (
  roleId: number,
  permissionIds: number[],
) => {
  return gqlMutation<
    AssignPermissionsAllTenantsResponse,
    AssignPermissionsVariables
  >(ROLES_ASSIGN_PERMISSIONS_ALL_TENANTS_MUTATION, {
    roleAssignPermissionsInput: {
      roleId,
      permissionIds,
    },
  });
};

export const exportRolePermissions = async () => {
  return gqlQuery<ExportPermissionsResponse>(ROLES_EXPORT_PERMISSIONS_QUERY);
};

export const importRolePermissions = async (payload: string) => {
  return gqlMutation<ImportPermissionsResponse, ImportPermissionsVariables>(
    ROLES_IMPORT_PERMISSIONS_MUTATION,
    { payload },
  );
};

export const exportOneRolePermissions = async (roleId: number) => {
  return gqlQuery<ExportRolePermissionsResponse, ExportRolePermissionsVariables>(
    ROLES_EXPORT_ROLE_PERMISSIONS_QUERY,
    { roleId },
  );
};

export const importOneRolePermissions = async (roleId: number, payload: string) => {
  return gqlMutation<ImportRolePermissionsResponse, ImportRolePermissionsVariables>(
    ROLES_IMPORT_ROLE_PERMISSIONS_MUTATION,
    { roleId, payload },
  );
};

import dataSource from '../data-source.js';
import { Role } from '../../src/resources/roles/entities/role.entity.js';
import { Permission } from '../../src/resources/permissions/entities/permission.entity.js';
import { Tenant } from '../../src/resources/tenants/entities/tenant.entity.js';
import { RolePermission } from '../../src/resources/permissions/entities/role-permission.entity.js';

async function ensureRolePermissions(
  rolePermissionRepository: ReturnType<typeof dataSource.getRepository<RolePermission>>,
  role: Role,
  codes: string[],
  permissionsMap: Map<string, Permission>,
  tenantId: string,
): Promise<void> {
  let addedCount = 0;
  for (const code of codes) {
    const permission = permissionsMap.get(code);
    if (!permission) {
      console.log(`- Skip missing permission in DB: ${code}`);
      continue;
    }
    const existing = await rolePermissionRepository.findOne({
      where: { roleId: role.id, permissionId: permission.id, tenantId },
    });
    if (existing) {
      continue;
    }
    await rolePermissionRepository.save(
      rolePermissionRepository.create({
        roleId: role.id,
        permissionId: permission.id,
        tenantId,
      }),
    );
    addedCount += 1;
  }
  console.log(
    `✓ Ensured default permissions for ${role.code} role (added ${addedCount})`,
  );
}

export async function seedRolePermissions(): Promise<void> {
  let shouldCloseConnection = false;

  try {
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
      shouldCloseConnection = true;
      console.log('✓ Database connection initialized');
    }

    const roleRepository = dataSource.getRepository(Role);
    const permissionRepository = dataSource.getRepository(Permission);
    const tenantRepository = dataSource.getRepository(Tenant);
    const rolePermissionRepository = dataSource.getRepository(RolePermission);

    const superadminRole = await roleRepository.findOne({
      where: { code: 'superadmin' },
    });
    const adminRole = await roleRepository.findOne({ where: { code: 'admin' } });
    const operatorRole = await roleRepository.findOne({
      where: { code: 'operator' },
    });
    if (!superadminRole || !adminRole || !operatorRole) {
      throw new Error('Roles not found. Please run roles seeder first.');
    }

    const defaultTenant = await tenantRepository.findOne({
      where: { code: process.env.DEFAULT_TENANT_CODE || 'default' },
    });
    if (!defaultTenant) {
      throw new Error('Default tenant not found. Please run tenants seeder first.');
    }

    const allPermissions = await permissionRepository.find();
    const permissionsMap = new Map(allPermissions.map((row) => [row.code, row]));

    await rolePermissionRepository.delete({ roleId: superadminRole.id });
    console.log(
      '✓ Superadmin role: no permissions in DB (handled by PermissionsGuard bypass)',
    );

    await ensureRolePermissions(
      rolePermissionRepository,
      adminRole,
      [
        'users.create',
        'users.read',
        'users.update',
        'users.delete',
        'users.restore',
        'users.force_delete',
        'users.impersonate',
        'units.read',
        'units.create',
        'units.update',
        'units.delete',
        'units.restore',
        'units.force_delete',
        'roles.read',
        'tenants.read',
        'tenants.create',
        'tenants.update',
        'tenants.delete',
        'tenants.restore',
        'tenants.force_delete',
        'user_roles.read',
        'user_role_scopes.read',
        'user_role_scopes.create',
        'user_role_scopes.update',
        'user_role_scopes.delete',
        'blog_posts.create',
        'blog_posts.read',
        'blog_posts.update',
        'blog_posts.delete',
        'blog_posts.restore',
        'blog_posts.publish',
        'blog_pages.create',
        'blog_pages.read',
        'blog_pages.update',
        'blog_pages.delete',
        'blog_pages.restore',
        'blog_pages.publish',
        'ai.call',
        'blog_categories.create',
        'blog_categories.read',
        'blog_categories.update',
        'blog_categories.delete',
        'blog_tags.create',
        'blog_tags.read',
        'blog_tags.update',
        'blog_tags.delete',
        'media.read',
        'media.upload',
        'media.create',
        'media.delete',
        'contact_submissions.read',
        'contact_submissions.delete',
        'contact_submissions.reply',
        'blog_post_comments.read',
        'blog_post_comments.update',
        'blog_post_comments.approve',
        'blog_post_comments.reply',
        'blog_post_comments.delete',
        'blog_post_comments.restore',
        'blog_post_comments.force_delete',
      ],
      permissionsMap,
      defaultTenant.id,
    );

    await ensureRolePermissions(
      rolePermissionRepository,
      operatorRole,
      ['users.read', 'units.read'],
      permissionsMap,
      defaultTenant.id,
    );

    console.log('✓ Role-permissions seeding completed');
  } catch (error) {
    console.error('✗ Error seeding role-permissions:', error);
    throw error;
  } finally {
    if (shouldCloseConnection && dataSource.isInitialized) {
      await dataSource.destroy();
      console.log('✓ Database connection closed');
    }
  }
}

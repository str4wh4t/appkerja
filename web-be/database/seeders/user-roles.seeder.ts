import dataSource from '../data-source.js';
import { User } from '../../src/resources/users/entities/user.entity.js';
import { Role } from '../../src/resources/roles/entities/role.entity.js';
import { Tenant } from '../../src/resources/tenants/entities/tenant.entity.js';
import { UserRole } from '../../src/resources/user-roles/entities/user-role.entity.js';

async function ensureAssignment(
  userRoleRepository: ReturnType<typeof dataSource.getRepository<UserRole>>,
  userId: string,
  roleId: number,
  tenantId: string,
  label: string,
): Promise<void> {
  const existing = await userRoleRepository.findOne({
    where: { userId, roleId, tenantId },
  });
  if (existing) {
    console.log(`✓ ${label} already assigned`);
    return;
  }
  await userRoleRepository.save(
    userRoleRepository.create({ userId, roleId, tenantId }),
  );
  console.log(`✓ Assigned ${label}`);
}

export async function seedUserRoles(): Promise<void> {
  let shouldCloseConnection = false;

  try {
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
      shouldCloseConnection = true;
      console.log('✓ Database connection initialized');
    }

    const userRepository = dataSource.getRepository(User);
    const roleRepository = dataSource.getRepository(Role);
    const tenantRepository = dataSource.getRepository(Tenant);
    const userRoleRepository = dataSource.getRepository(UserRole);
    const defaultTenant = await tenantRepository.findOne({
      where: { code: process.env.DEFAULT_TENANT_CODE || 'default' },
    });
    if (!defaultTenant) {
      console.log('⚠️  Default tenant not found. Please run tenants seeder first.');
      return;
    }

    const superadminUser = await userRepository.findOne({
      where: { username: 'superadmin' },
    });
    const superadminRole = await roleRepository.findOne({
      where: { code: 'superadmin' },
    });
    const adminRole = await roleRepository.findOne({
      where: { code: 'admin' },
    });
    const adminJhon = await userRepository.findOne({
      where: { username: process.env.ADMIN_JHON_USERNAME || 'jhon.doe' },
    });

    if (!superadminUser || !superadminRole) {
      console.log('⚠️  Superadmin user or role not found. Run users and roles seeders first.');
      return;
    }
    if (!adminRole || !adminJhon) {
      console.log('⚠️  Admin user or role not found. Run users and roles seeders first.');
      return;
    }

    await ensureAssignment(
      userRoleRepository,
      superadminUser.id,
      superadminRole.id,
      defaultTenant.id,
      'superadmin role to superadmin user',
    );
    await ensureAssignment(
      userRoleRepository,
      adminJhon.id,
      adminRole.id,
      defaultTenant.id,
      'admin role to jhon.doe',
    );

    console.log('✓ User-roles seeding completed');
  } catch (error) {
    console.error('✗ Error seeding user-roles:', error);
    throw error;
  } finally {
    if (shouldCloseConnection && dataSource.isInitialized) {
      await dataSource.destroy();
      console.log('✓ Database connection closed');
    }
  }
}

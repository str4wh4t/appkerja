import { DataSource } from 'typeorm';
import dataSource from '../data-source.js';
import { Permission } from '../../src/resources/permissions/entities/permission.entity.js';

interface PermissionData {
  code: string;
  name: string;
  description: string;
  resource: string;
  action: string;
}

const resources = [
  'users',
  'units',
  'roles',
  'permissions',
  'tenants',
  'user_role_scopes',
  'user_roles',
  'blog_posts',
  'blog_pages',
  'blog_categories',
  'blog_tags',
];

const actions = ['create', 'read', 'update', 'delete'];

/** CRUD subset: only `read` (e.g. list roles, view the permission catalog, list user–role pairs). */
const readOnlyResources: string[] = ['roles', 'permissions', 'user_roles'];

// Resources that have deletedAt (soft delete) and need restore permission
const resourcesWithRestore = [
  'users',
  'units',
  'tenants',
  'blog_posts',
  'blog_pages',
];

const permissionsData: PermissionData[] = [];

for (const action of ['read', 'upload', 'create', 'delete']) {
  permissionsData.push({ code: `media.${action}`, name: `${action.charAt(0).toUpperCase() + action.slice(1)} media`, description: `Permission to ${action} media`, resource: 'media', action });
}

// Generate permissions for all resource-action combinations
for (const resource of resources) {
  const actionsForResource = readOnlyResources.includes(resource) ? ['read'] : actions;
  for (const action of actionsForResource) {
    permissionsData.push({
      code: `${resource}.${action}`,
      name: `${action.charAt(0).toUpperCase() + action.slice(1)} ${resource.charAt(0).toUpperCase() + resource.slice(1)}`,
      description: `Permission to ${action} ${resource}`,
      resource: resource,
      action: action,
    });
  }

  // Add restore permission for resources with soft delete
  if (resourcesWithRestore.includes(resource)) {
    permissionsData.push({
      code: `${resource}.restore`,
      name: `Restore ${resource.charAt(0).toUpperCase() + resource.slice(1)}`,
      description: `Permission to restore soft-deleted ${resource}`,
      resource: resource,
      action: 'restore',
    });
  }
}

// Additional custom permission outside CRUD
permissionsData.push({
  code: 'users.impersonate',
  name: 'Impersonate Users',
  description: 'Permission to impersonate other users and exit impersonation',
  resource: 'users',
  action: 'impersonate',
});

permissionsData.push({
  code: 'blog_posts.publish',
  name: 'Publish blog posts',
  description: 'Permission to schedule, publish, or archive blog posts',
  resource: 'blog_posts',
  action: 'publish',
});

permissionsData.push({
  code: 'blog_pages.publish',
  name: 'Publish blog pages',
  description: 'Permission to schedule, publish, or archive blog pages',
  resource: 'blog_pages',
  action: 'publish',
});

permissionsData.push({
  code: 'ai.call',
  name: 'Call AI',
  description: 'Permission to request AI-generated content from configured providers',
  resource: 'ai',
  action: 'call',
});

for (const action of ['read', 'delete', 'reply'] as const) {
  permissionsData.push({
    code: `contact_submissions.${action}`,
    name: `${action.charAt(0).toUpperCase() + action.slice(1)} contact submissions`,
    description: `Permission to ${action} public contact form submissions`,
    resource: 'contact_submissions',
    action,
  });
}

for (const action of [
  'read',
  'update',
  'approve',
  'reply',
  'delete',
  'restore',
  'force_delete',
] as const) {
  permissionsData.push({
    code: `blog_post_comments.${action}`,
    name: `${action.charAt(0).toUpperCase() + action.slice(1).replace('_', ' ')} blog post comments`,
    description: `Permission to ${action.replace('_', ' ')} blog post comments`,
    resource: 'blog_post_comments',
    action,
  });
}

const resourcesWithForceDelete = ['users', 'units', 'tenants'];

for (const resource of resourcesWithForceDelete) {
  permissionsData.push({
    code: `${resource}.force_delete`,
    name: `Force delete ${resource.charAt(0).toUpperCase() + resource.slice(1)}`,
    description: `Permanent delete of soft-deleted ${resource} (respects DB FK)`,
    resource,
    action: 'force_delete',
  });
}

export async function seedPermissions(): Promise<void> {
  let shouldCloseConnection = false;

  try {
    // Initialize connection if not already initialized
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
      shouldCloseConnection = true;
      console.log('✓ Database connection initialized');
    }

    const permissionRepository = dataSource.getRepository(Permission);

    for (const permissionData of permissionsData) {
      // Check if permission exists
      let existingPermission = await permissionRepository.findOne({
        where: { code: permissionData.code },
      });

      if (existingPermission) {
        // Update existing permission
        existingPermission.name = permissionData.name;
        existingPermission.description = permissionData.description;
        existingPermission.resource = permissionData.resource;
        existingPermission.action = permissionData.action;
        await permissionRepository.save(existingPermission);
        console.log(`✓ Updated permission: ${permissionData.code}`);
      } else {
        // Insert new permission
        const newPermission = permissionRepository.create(permissionData);
        await permissionRepository.save(newPermission);
        console.log(`✓ Inserted permission: ${permissionData.code}`);
      }
    }

    console.log('✓ Permissions seeding completed');
  } catch (error) {
    console.error('✗ Error seeding permissions:', error);
    throw error;
  } finally {
    // Close connection if we opened it
    if (shouldCloseConnection && dataSource.isInitialized) {
      await dataSource.destroy();
      console.log('✓ Database connection closed');
    }
  }
}

// Run seeder if executed directly
if (require.main === module) {
  seedPermissions()
    .then(() => {
      console.log('Seeder completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Seeder failed:', error);
      process.exit(1);
    });
}

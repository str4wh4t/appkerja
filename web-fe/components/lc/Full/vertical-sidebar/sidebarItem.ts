export interface menu {
  header?: string;
  title?: string;
  icon?: any;
  to?: string;
  chip?: string;
  BgColor?: string;
  chipBgColor?: string;
  chipColor?: string;
  chipVariant?: string;
  chipIcon?: string;
  children?: menu[];
  disabled?: boolean;
  type?: string;
  subCaption?: string;
  requiredPermission?: string;
  /** Visible when the session has any of these permission codes. */
  requiredAnyPermissions?: string[];
  /** Visible only when the permission set is the superadmin bypass (`*`). */
  superadminOnly?: boolean;
  /** Visible only when the active tenant is the default tenant. */
  defaultTenantOnly?: boolean;
}

const sidebarItem: menu[] = [
  { header: "Home" },
  {
    title: "Dashboard",
    icon: "screencast-2-linear",
    BgColor: "primary",
    to: "/dashboards/dashboard",
  },
  {
    title: "Messages",
    icon: "letter-linear",
    BgColor: "success",
    to: "/messages",
  },
  {
    title: "Notifications",
    icon: "bell-linear",
    BgColor: "warning",
    to: "/notifications",
  },
  { header: "Access" },
  {
    title: "Users",
    icon: "users-group-rounded-linear",
    BgColor: "secondary",
    to: "/users",
    requiredPermission: "users.read",
  },
  {
    title: "Roles",
    icon: "shield-user-linear",
    BgColor: "warning",
    to: "/roles",
    requiredAnyPermissions: ["roles.read", "permissions.read"],
  },
  {
    title: "User role scopes",
    icon: "link-round-linear",
    BgColor: "primary",
    to: "/user-role-scopes",
    requiredPermission: "user_role_scopes.read",
  },
  {
    title: "Units",
    icon: "buildings-2-linear",
    BgColor: "info",
    to: "/units",
    requiredPermission: "units.read",
  },
  { header: "CMS" },
  {
    title: "Media library",
    icon: "gallery-linear",
    BgColor: "info",
    to: "/media",
    requiredPermission: "media.read",
  },
  {
    title: "Blogs",
    icon: "notebook-linear",
    BgColor: "primary",
    to: "/blogs",
    requiredPermission: "blogs.read",
    defaultTenantOnly: true,
  },
  {
    title: "Blog categories",
    icon: "folder-linear",
    BgColor: "info",
    to: "/blog-categories",
    requiredPermission: "blog_categories.read",
    defaultTenantOnly: true,
  },
  {
    title: "Blog tags",
    icon: "tag-linear",
    BgColor: "warning",
    to: "/blog-tags",
    requiredPermission: "blog_tags.read",
    defaultTenantOnly: true,
  },
  { header: "Tenancy" },
  {
    title: "Tenants",
    icon: "global-linear",
    BgColor: "purple",
    to: "/tenants",
    requiredPermission: "tenants.read",
  },
  { header: "System" },
  {
    title: "Job queues",
    icon: "server-square-cloud-linear",
    BgColor: "success",
    to: "/system/job-queues",
    superadminOnly: true,
  },
  {
    title: "Logs",
    icon: "document-text-linear",
    BgColor: "warning",
    to: "/system/logs",
    superadminOnly: true,
  },
];

export default sidebarItem;

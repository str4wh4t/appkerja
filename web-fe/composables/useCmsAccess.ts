import { getBlogsCmsAccess } from "@/services/graphql/blogs.service";

export const requireCmsAccess = async (): Promise<boolean> => {
  try {
    const response = await getBlogsCmsAccess();
    if (response.data?.blogsFindCmsAccess) return true;
  } catch {
    // Fall through to the dashboard when CMS is not available.
  }
  await navigateTo("/dashboards/dashboard");
  return false;
};

export const slugifyBlogValue = (value: string, maxLength = 180) => {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
};

import { getBlogPostsAccess } from "@/services/graphql/blog-posts.service";

export const requireBlogAccess = async (): Promise<boolean> => {
  try {
    const response = await getBlogPostsAccess();
    if (response.data?.blogPostsFindAccess) return true;
  } catch {
    // Fall through to the dashboard when blog access is unavailable.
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

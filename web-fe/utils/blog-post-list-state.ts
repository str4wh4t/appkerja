export const BLOG_POST_LIST_STATE_KEY = "blackpearl:blogs-list";
export const BLOG_POST_LIST_PENDING_KEY = "blackpearl:blogs-list-pending";
export const BLOG_POST_LIST_NOTICE_KEY = "blackpearl:blogs-notice";

export const getBlogPostListReturnPath = (): "/blog-posts" | "/blog-posts-grid" => {
  if (!import.meta.client) return "/blog-posts";
  try {
    const saved = JSON.parse(sessionStorage.getItem(BLOG_POST_LIST_STATE_KEY) || "{}");
    return saved.mode === "grid" ? "/blog-posts-grid" : "/blog-posts";
  } catch {
    return "/blog-posts";
  }
};

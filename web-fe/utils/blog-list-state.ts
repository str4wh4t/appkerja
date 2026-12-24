export const BLOG_LIST_STATE_KEY = "appkerja:blogs-list";
export const BLOG_LIST_PENDING_KEY = "appkerja:blogs-list-pending";
export const BLOG_LIST_NOTICE_KEY = "appkerja:blogs-notice";

export const getBlogListReturnPath = (): "/blogs" | "/blogs-grid" => {
  if (!import.meta.client) return "/blogs";
  try {
    const saved = JSON.parse(sessionStorage.getItem(BLOG_LIST_STATE_KEY) || "{}");
    return saved.mode === "grid" ? "/blogs-grid" : "/blogs";
  } catch {
    return "/blogs";
  }
};

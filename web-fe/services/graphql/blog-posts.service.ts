import { gql } from "@apollo/client/core";
import { gqlMutation, gqlQuery } from "./client";
import { gqlMultipartMutate } from "./multipart-mutate";

export type BlogPostStatus = "draft" | "scheduled" | "published" | "archived";

export type BlogCategoryRef = {
  id: string;
  name: string;
  slug: string;
};

export type BlogTagRef = {
  id: string;
  name: string;
  slug: string;
};

export type BlogPostImageRow = {
  kind: string;
  width?: number | null;
  height?: number | null;
  sizeBytes?: number | null;
};

export type BlogPostRow = {
  id: string;
  tenantId: string;
  blogCategoryId: string;
  authorUserId: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  content: string;
  imageUrl?: string | null;
  imageAlt?: string | null;
  landscape43Url?: string | null;
  thumbnailUrl?: string | null;
  youtubeUrl?: string | null;
  squareUrl?: string | null;
  portraitUrl?: string | null;
  storyUrl?: string | null;
  images?: BlogPostImageRow[] | null;
  imageGenerateStatus?: string | null;
  imageGenerateError?: string | null;
  imageGeneratedAt?: string | null;
  status: BlogPostStatus;
  featured: boolean;
  commentsEnabled: boolean;
  publishedAt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoImageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  category?: BlogCategoryRef | null;
  tags?: BlogTagRef[] | null;
  authorName?: string | null;
};

const BLOG_FIELDS = `
  id
  tenantId
  blogCategoryId
  authorUserId
  title
  slug
  excerpt
  content
  imageUrl
  imageAlt
  thumbnailUrl
  youtubeUrl
  squareUrl
  portraitUrl
  storyUrl
  landscape43Url
  imageGenerateStatus
  imageGenerateError
  imageGeneratedAt
  status
  featured
  commentsEnabled
  publishedAt
  seoTitle
  seoDescription
  seoImageUrl
  createdAt
  updatedAt
  authorName
  category { id name slug }
  tags { id name slug }
`;

const BLOG_POSTS_ACCESS_QUERY = gql`
  query BlogPostsFindAccess {
    blogPostsFindAccess
  }
`;

const BLOG_GENERATE_SEO = gql`
  mutation BlogPostsGenerateSeo($title: String!, $content: String!) {
    blogPostsGenerateSeo(title: $title, content: $content) { seoTitle seoDescription }
  }
`;

const BLOG_PAGINATED_QUERY = gql`
  query BlogPostsFindAllPaginated($paginationInput: BlogPostPaginationInput) {
    blogPostsFindAllPaginated(paginationInput: $paginationInput) {
      data { ${BLOG_FIELDS} }
      total
      page
      limit
      totalPages
      hasNextPage
    }
  }
`;

const BLOG_ONE_QUERY = gql`
  query BlogPostsFindOne($id: ID!, $isDeleted: Boolean) {
    blogPostsFindOne(id: $id, isDeleted: $isDeleted) {
      ${BLOG_FIELDS}
      images { kind width height sizeBytes }
    }
  }
`;

const BLOG_CREATE_MUTATION = gql`
  mutation BlogPostsCreate($blogPostCreateInput: BlogPostCreateInput!) {
    blogPostsCreate(blogPostCreateInput: $blogPostCreateInput) {
      id
      title
      slug
    }
  }
`;

const BLOG_DUPLICATE_MUTATION = gql`
  mutation BlogPostsDuplicate($id: ID!) {
    blogPostsDuplicate(id: $id) {
      id
      title
      slug
      status
    }
  }
`;

const BLOG_CREATE_WITH_IMAGE = gql`
  mutation BlogPostsCreateWithImage($blogPostCreateInput: BlogPostCreateInput!, $file: Upload) {
    blogPostsCreateWithImage(blogPostCreateInput: $blogPostCreateInput, file: $file) { id }
  }
`;

const BLOG_UPDATE_WITH_IMAGE = gql`
  mutation BlogPostsUpdateWithImage($id: ID!, $blogPostUpdateInput: BlogPostUpdateInput!, $removeImage: Boolean!, $file: Upload) {
    blogPostsUpdateWithImage(id: $id, blogPostUpdateInput: $blogPostUpdateInput, removeImage: $removeImage, file: $file) { id }
  }
`;

const BLOG_UPDATE_MUTATION = gql`
  mutation BlogPostsUpdate($id: ID!, $blogPostUpdateInput: BlogPostUpdateInput!) {
    blogPostsUpdate(id: $id, blogPostUpdateInput: $blogPostUpdateInput) {
      id
      title
      slug
    }
  }
`;

const BLOG_PUBLISH_MUTATION = gql`
  mutation BlogPostsPublish($id: ID!) {
    blogPostsPublish(id: $id) { id }
  }
`;

const BLOG_UNPUBLISH_MUTATION = gql`
  mutation BlogPostsUnpublish($id: ID!) {
    blogPostsUnpublish(id: $id) { id }
  }
`;

const BLOG_SET_FEATURED_MUTATION = gql`
  mutation BlogPostsSetFeatured($id: ID!, $featured: Boolean!) {
    blogPostsSetFeatured(id: $id, featured: $featured) { id }
  }
`;

const BLOG_DELETE_MUTATION = gql`
  mutation BlogPostsDelete($id: ID!) {
    blogPostsDelete(id: $id)
  }
`;

const BLOG_RESTORE_MUTATION = gql`
  mutation BlogPostsRestore($id: ID!) {
    blogPostsRestore(id: $id) {
      id
      title
    }
  }
`;

const BLOG_IMAGE_UPDATE_MUTATION = gql`
  mutation BlogPostsBlogImageUpdate($blogPostImageUpdateInput: BlogPostImageUpdateInput!) {
    blogPostsImageUpdate(blogPostImageUpdateInput: $blogPostImageUpdateInput) {
      id
      imageUrl
      thumbnailUrl
    }
  }
`;

const BLOG_IMAGE_DELETE_MUTATION = gql`
  mutation BlogPostsBlogImageDelete($id: ID!) {
    blogPostsImageDelete(id: $id) {
      id
      imageUrl
      thumbnailUrl
    }
  }
`;

const BLOG_SEO_IMAGE_UPDATE_MUTATION = gql`
  mutation BlogPostsSeoImageUpdate($blogPostImageUpdateInput: BlogPostImageUpdateInput!) {
    blogPostsSeoImageUpdate(blogPostImageUpdateInput: $blogPostImageUpdateInput) {
      id
      seoImageUrl
    }
  }
`;

const BLOG_SEO_IMAGE_DELETE_MUTATION = gql`
  mutation BlogPostsSeoImageDelete($id: ID!) {
    blogPostsSeoImageDelete(id: $id) {
      id
      seoImageUrl
    }
  }
`;

const BLOG_IMAGES_GENERATE_MUTATION = gql`
  mutation BlogPostsImagesGenerate($ids: [ID!]!) {
    blogPostsImagesGenerate(ids: $ids) {
      queuedCount
      skippedCount
    }
  }
`;

export type BlogPostWriteInput = {
  title: string;
  slug?: string;
  excerpt?: string | null;
  content: string;
  blogCategoryId?: string | null;
  blogTagIds?: string[];
  status?: BlogPostStatus;
  featured?: boolean;
  commentsEnabled?: boolean;
  publishedAt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  imageAlt?: string | null;
};

const endpointAndToken = () => {
  const endpoint = String(useRuntimeConfig().public.graphqlEndpoint ?? "").trim();
  const accessToken = import.meta.client ? localStorage.getItem("accessToken") : null;
  return { endpoint, accessToken };
};

export const saveBlogPostWithImage = async (id: string | null, input: BlogPostWriteInput, file: File | null, removeImage: boolean) => {
  const query = id ? BLOG_UPDATE_WITH_IMAGE : BLOG_CREATE_WITH_IMAGE;
  const variables = id
    ? { id, blogPostUpdateInput: input, removeImage, file: null }
    : { blogPostCreateInput: input, file: null };
  if (!file) return gqlMutation<{ blogPostsCreateWithImage?: { id: string }; blogPostsUpdateWithImage?: { id: string } }>(query, variables);
  const { endpoint, accessToken } = endpointAndToken();
  return gqlMultipartMutate<{ blogPostsCreateWithImage?: { id: string }; blogPostsUpdateWithImage?: { id: string } }>({
    endpoint, accessToken, query, variables, file, fileMapPath: 'variables.file',
  });
};

export const generateBlogPostSeo = (title: string, content: string) =>
  gqlMutation<{ blogPostsGenerateSeo: { seoTitle: string; seoDescription: string } }>(BLOG_GENERATE_SEO, { title, content });

export const getBlogPostsAccess = async () => {
  return gqlQuery<{ blogPostsFindAccess: boolean }>(BLOG_POSTS_ACCESS_QUERY);
};

export const getBlogPostsPaginated = async (
  page: number,
  limit: number,
  search?: string,
  sortBy?: string,
  descending?: boolean,
  isDeleted?: boolean,
  status?: string,
  blogCategoryId?: string,
) => {
  return gqlQuery<{
    blogPostsFindAllPaginated: {
      data: BlogPostRow[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      hasNextPage: boolean;
    };
  }>(BLOG_PAGINATED_QUERY, {
    paginationInput: {
      page,
      limit,
      search: search || undefined,
      sortBy: sortBy || undefined,
      descending,
      isDeleted: Boolean(isDeleted),
      status: status || undefined,
      blogCategoryId: blogCategoryId || undefined,
    },
  });
};

export const getBlogPostById = async (id: string, isDeleted = false) => {
  return gqlQuery<{ blogPostsFindOne: BlogPostRow | null }>(BLOG_ONE_QUERY, { id, isDeleted });
};

export const createBlogPost = async (input: BlogPostWriteInput) => {
  return gqlMutation<{ blogPostsCreate: { id: string } | null }>(BLOG_CREATE_MUTATION, {
    blogPostCreateInput: input,
  });
};

export const duplicateBlogPostById = async (id: string) => {
  return gqlMutation<{ blogPostsDuplicate: { id: string; title: string; slug: string; status: string } }>(
    BLOG_DUPLICATE_MUTATION,
    { id },
  );
};

export const updateBlogPostById = async (id: string, input: Partial<BlogPostWriteInput>) => {
  return gqlMutation<{ blogPostsUpdate: { id: string } | null }>(BLOG_UPDATE_MUTATION, {
    id,
    blogPostUpdateInput: input,
  });
};

export const publishBlogPostById = async (id: string) => {
  return gqlMutation<{ blogPostsPublish: { id: string } | null }>(BLOG_PUBLISH_MUTATION, { id });
};

export const unpublishBlogPostById = async (id: string) => {
  return gqlMutation<{ blogPostsUnpublish: { id: string } | null }>(BLOG_UNPUBLISH_MUTATION, { id });
};

export const setBlogPostFeaturedById = async (id: string, featured: boolean) => {
  return gqlMutation<{ blogPostsSetFeatured: { id: string } | null }>(BLOG_SET_FEATURED_MUTATION, {
    id,
    featured,
  });
};

export const deleteBlogPostById = async (id: string) => {
  return gqlMutation<{ blogPostsDelete: boolean }>(BLOG_DELETE_MUTATION, { id });
};

export const restoreBlogPostById = async (id: string) => {
  return gqlMutation<{ blogPostsRestore: { id: string } | null }>(BLOG_RESTORE_MUTATION, { id });
};

const uploadBlogPostImage = async (
  mutation:
    | typeof BLOG_IMAGE_UPDATE_MUTATION
    | typeof BLOG_SEO_IMAGE_UPDATE_MUTATION,
  id: string,
  file: File,
) => {
  const { endpoint, accessToken } = endpointAndToken();
  return gqlMultipartMutate({
    endpoint,
    accessToken,
    query: mutation,
    variables: {
      blogPostImageUpdateInput: {
        id,
        fileUpload: null,
      },
    },
    file,
    fileMapPath: "variables.blogPostImageUpdateInput.fileUpload",
  });
};

export const updateBlogPostImage = async (id: string, file: File) => {
  return uploadBlogPostImage(BLOG_IMAGE_UPDATE_MUTATION, id, file);
};

export const deleteBlogPostImage = async (id: string) => {
  return gqlMutation(BLOG_IMAGE_DELETE_MUTATION, { id });
};

export const updateBlogPostSeoImage = async (id: string, file: File) => {
  return uploadBlogPostImage(BLOG_SEO_IMAGE_UPDATE_MUTATION, id, file);
};

export const deleteBlogPostSeoImage = async (id: string) => {
  return gqlMutation(BLOG_SEO_IMAGE_DELETE_MUTATION, { id });
};

export const generateBlogPostImages = async (ids: string[]) => {
  return gqlMutation<{
    blogPostsImagesGenerate: { queuedCount: number; skippedCount: number };
  }>(BLOG_IMAGES_GENERATE_MUTATION, { ids });
};

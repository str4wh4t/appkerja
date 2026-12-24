import { gql } from "@apollo/client/core";
import { gqlMutation, gqlQuery } from "./client";
import { gqlMultipartMutate } from "./multipart-mutate";

export type BlogStatus = "draft" | "scheduled" | "published" | "archived";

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

export type BlogImageRow = {
  kind: string;
  width?: number | null;
  height?: number | null;
  sizeBytes?: number | null;
};

export type BlogRow = {
  id: string;
  tenantId: string;
  categoryId?: string | null;
  authorUserId: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  content: string;
  imageUrl?: string | null;
  thumbnailUrl?: string | null;
  youtubeUrl?: string | null;
  squareUrl?: string | null;
  portraitUrl?: string | null;
  storyUrl?: string | null;
  images?: BlogImageRow[] | null;
  imageGenerateStatus?: string | null;
  imageGenerateError?: string | null;
  imageGeneratedAt?: string | null;
  status: BlogStatus;
  featured: boolean;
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
  categoryId
  authorUserId
  title
  slug
  excerpt
  content
  imageUrl
  thumbnailUrl
  youtubeUrl
  squareUrl
  portraitUrl
  storyUrl
  imageGenerateStatus
  imageGenerateError
  imageGeneratedAt
  status
  featured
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

const BLOG_CMS_ACCESS_QUERY = gql`
  query BlogsFindCmsAccess {
    blogsFindCmsAccess
  }
`;

const BLOG_GENERATE_SEO = gql`
  mutation BlogsGenerateSeo($title: String!, $content: String!) {
    blogsGenerateSeo(title: $title, content: $content) { seoTitle seoDescription }
  }
`;

const BLOG_PAGINATED_QUERY = gql`
  query BlogsFindAllPaginated($paginationInput: BlogPaginationInput) {
    blogsFindAllPaginated(paginationInput: $paginationInput) {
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
  query BlogsFindOne($id: ID!, $isDeleted: Boolean) {
    blogsFindOne(id: $id, isDeleted: $isDeleted) {
      ${BLOG_FIELDS}
      images { kind width height sizeBytes }
    }
  }
`;

const BLOG_CREATE_MUTATION = gql`
  mutation BlogsCreate($blogCreateInput: BlogCreateInput!) {
    blogsCreate(blogCreateInput: $blogCreateInput) {
      id
      title
      slug
    }
  }
`;

const BLOG_DUPLICATE_MUTATION = gql`
  mutation BlogsDuplicate($id: ID!) {
    blogsDuplicate(id: $id) {
      id
      title
      slug
      status
    }
  }
`;

const BLOG_CREATE_WITH_IMAGE = gql`
  mutation BlogsCreateWithImage($blogCreateInput: BlogCreateInput!, $file: Upload) {
    blogsCreateWithImage(blogCreateInput: $blogCreateInput, file: $file) { id }
  }
`;

const BLOG_UPDATE_WITH_IMAGE = gql`
  mutation BlogsUpdateWithImage($id: ID!, $blogUpdateInput: BlogUpdateInput!, $removeImage: Boolean!, $file: Upload) {
    blogsUpdateWithImage(id: $id, blogUpdateInput: $blogUpdateInput, removeImage: $removeImage, file: $file) { id }
  }
`;

const BLOG_UPDATE_MUTATION = gql`
  mutation BlogsUpdate($id: ID!, $blogUpdateInput: BlogUpdateInput!) {
    blogsUpdate(id: $id, blogUpdateInput: $blogUpdateInput) {
      id
      title
      slug
    }
  }
`;

const BLOG_PUBLISH_MUTATION = gql`
  mutation BlogsPublish($id: ID!) {
    blogsPublish(id: $id) { id }
  }
`;

const BLOG_UNPUBLISH_MUTATION = gql`
  mutation BlogsUnpublish($id: ID!) {
    blogsUnpublish(id: $id) { id }
  }
`;

const BLOG_SET_FEATURED_MUTATION = gql`
  mutation BlogsSetFeatured($id: ID!, $featured: Boolean!) {
    blogsSetFeatured(id: $id, featured: $featured) { id }
  }
`;

const BLOG_DELETE_MUTATION = gql`
  mutation BlogsDelete($id: ID!) {
    blogsDelete(id: $id)
  }
`;

const BLOG_RESTORE_MUTATION = gql`
  mutation BlogsRestore($id: ID!) {
    blogsRestore(id: $id) {
      id
      title
    }
  }
`;

const BLOG_IMAGE_UPDATE_MUTATION = gql`
  mutation BlogsBlogImageUpdate($blogImageUpdateInput: BlogImageUpdateInput!) {
    blogsBlogImageUpdate(blogImageUpdateInput: $blogImageUpdateInput) {
      id
      imageUrl
      thumbnailUrl
    }
  }
`;

const BLOG_IMAGE_DELETE_MUTATION = gql`
  mutation BlogsBlogImageDelete($id: ID!) {
    blogsBlogImageDelete(id: $id) {
      id
      imageUrl
      thumbnailUrl
    }
  }
`;

const BLOG_SEO_IMAGE_UPDATE_MUTATION = gql`
  mutation BlogsSeoImageUpdate($blogImageUpdateInput: BlogImageUpdateInput!) {
    blogsSeoImageUpdate(blogImageUpdateInput: $blogImageUpdateInput) {
      id
      seoImageUrl
    }
  }
`;

const BLOG_SEO_IMAGE_DELETE_MUTATION = gql`
  mutation BlogsSeoImageDelete($id: ID!) {
    blogsSeoImageDelete(id: $id) {
      id
      seoImageUrl
    }
  }
`;

const BLOG_IMAGES_GENERATE_MUTATION = gql`
  mutation BlogsImagesGenerate($ids: [ID!]!) {
    blogsImagesGenerate(ids: $ids) {
      queuedCount
      skippedCount
    }
  }
`;

export type BlogWriteInput = {
  title: string;
  slug?: string;
  excerpt?: string | null;
  content: string;
  categoryId?: string | null;
  tagIds?: string[];
  status?: BlogStatus;
  featured?: boolean;
  publishedAt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
};

const endpointAndToken = () => {
  const endpoint = String(useRuntimeConfig().public.graphqlEndpoint ?? "").trim();
  const accessToken = import.meta.client ? localStorage.getItem("accessToken") : null;
  return { endpoint, accessToken };
};

export const saveBlogWithImage = async (id: string | null, input: BlogWriteInput, file: File | null, removeImage: boolean) => {
  const query = id ? BLOG_UPDATE_WITH_IMAGE : BLOG_CREATE_WITH_IMAGE;
  const variables = id
    ? { id, blogUpdateInput: input, removeImage, file: null }
    : { blogCreateInput: input, file: null };
  if (!file) return gqlMutation<{ blogsCreateWithImage?: { id: string }; blogsUpdateWithImage?: { id: string } }>(query, variables);
  const { endpoint, accessToken } = endpointAndToken();
  return gqlMultipartMutate<{ blogsCreateWithImage?: { id: string }; blogsUpdateWithImage?: { id: string } }>({
    endpoint, accessToken, query, variables, file, fileMapPath: 'variables.file',
  });
};

export const generateBlogSeo = (title: string, content: string) =>
  gqlMutation<{ blogsGenerateSeo: { seoTitle: string; seoDescription: string } }>(BLOG_GENERATE_SEO, { title, content });

export const getBlogsCmsAccess = async () => {
  return gqlQuery<{ blogsFindCmsAccess: boolean }>(BLOG_CMS_ACCESS_QUERY);
};

export const getBlogsPaginated = async (
  page: number,
  limit: number,
  search?: string,
  sortBy?: string,
  descending?: boolean,
  isDeleted?: boolean,
  status?: string,
  categoryId?: string,
) => {
  return gqlQuery<{
    blogsFindAllPaginated: {
      data: BlogRow[];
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
      categoryId: categoryId || undefined,
    },
  });
};

export const getBlogById = async (id: string, isDeleted = false) => {
  return gqlQuery<{ blogsFindOne: BlogRow | null }>(BLOG_ONE_QUERY, { id, isDeleted });
};

export const createBlog = async (input: BlogWriteInput) => {
  return gqlMutation<{ blogsCreate: { id: string } | null }>(BLOG_CREATE_MUTATION, {
    blogCreateInput: input,
  });
};

export const duplicateBlogById = async (id: string) => {
  return gqlMutation<{ blogsDuplicate: { id: string; title: string; slug: string; status: string } }>(
    BLOG_DUPLICATE_MUTATION,
    { id },
  );
};

export const updateBlogById = async (id: string, input: Partial<BlogWriteInput>) => {
  return gqlMutation<{ blogsUpdate: { id: string } | null }>(BLOG_UPDATE_MUTATION, {
    id,
    blogUpdateInput: input,
  });
};

export const publishBlogById = async (id: string) => {
  return gqlMutation<{ blogsPublish: { id: string } | null }>(BLOG_PUBLISH_MUTATION, { id });
};

export const unpublishBlogById = async (id: string) => {
  return gqlMutation<{ blogsUnpublish: { id: string } | null }>(BLOG_UNPUBLISH_MUTATION, { id });
};

export const setBlogFeaturedById = async (id: string, featured: boolean) => {
  return gqlMutation<{ blogsSetFeatured: { id: string } | null }>(BLOG_SET_FEATURED_MUTATION, {
    id,
    featured,
  });
};

export const deleteBlogById = async (id: string) => {
  return gqlMutation<{ blogsDelete: boolean }>(BLOG_DELETE_MUTATION, { id });
};

export const restoreBlogById = async (id: string) => {
  return gqlMutation<{ blogsRestore: { id: string } | null }>(BLOG_RESTORE_MUTATION, { id });
};

const uploadBlogsImage = async (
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
      blogImageUpdateInput: {
        id,
        fileUpload: null,
      },
    },
    file,
    fileMapPath: "variables.blogImageUpdateInput.fileUpload",
  });
};

export const updateBlogImage = async (id: string, file: File) => {
  return uploadBlogsImage(BLOG_IMAGE_UPDATE_MUTATION, id, file);
};

export const deleteBlogImage = async (id: string) => {
  return gqlMutation(BLOG_IMAGE_DELETE_MUTATION, { id });
};

export const updateBlogSeoImage = async (id: string, file: File) => {
  return uploadBlogsImage(BLOG_SEO_IMAGE_UPDATE_MUTATION, id, file);
};

export const deleteBlogSeoImage = async (id: string) => {
  return gqlMutation(BLOG_SEO_IMAGE_DELETE_MUTATION, { id });
};

export const generateBlogImages = async (ids: string[]) => {
  return gqlMutation<{
    blogsImagesGenerate: { queuedCount: number; skippedCount: number };
  }>(BLOG_IMAGES_GENERATE_MUTATION, { ids });
};

import { gql } from '@apollo/client/core';
import { gqlMutation, gqlQuery } from './client';
import { gqlMultipartMutate } from './multipart-mutate';

export type BlogPageStatus = 'draft' | 'scheduled' | 'published' | 'archived';

export type BlogPageRow = {
  id: string;
  tenantId: string;
  parentId?: string | null;
  authorUserId: string;
  title: string;
  slug: string;
  path: string;
  content: string;
  imageUrl?: string | null;
  imageAlt?: string | null;
  landscape43Url?: string | null;
  thumbnailUrl?: string | null;
  seoImageUrl?: string | null;
  youtubeUrl?: string | null;
  squareUrl?: string | null;
  portraitUrl?: string | null;
  storyUrl?: string | null;
  imageGenerateStatus?: string | null;
  imageGenerateError?: string | null;
  imageGeneratedAt?: string | null;
  images?: Array<{ kind: string; url: string; width?: number | null; height?: number | null; sizeBytes?: number | null }>;
  status: BlogPageStatus;
  showInNavigation?: boolean;
  navigationOrder?: number;
  publishedAt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  createdAt: string;
  updatedAt: string;
  authorName?: string | null;
  parent?: { id: string; title: string; slug: string; path?: string } | null;
};

export type BlogPageInput = {
  title: string;
  slug?: string;
  parentId?: string | null;
  content: string;
  status?: BlogPageStatus;
  publishedAt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  imageAlt?: string | null;
  showInNavigation?: boolean;
  navigationOrder?: number;
};

const endpointAndToken = () => ({
  endpoint: String(useRuntimeConfig().public.graphqlEndpoint ?? '').trim(),
  accessToken: import.meta.client ? localStorage.getItem('accessToken') : null,
});

const PAGE_FIELDS = `
  id tenantId parentId authorUserId title slug path content imageUrl imageAlt thumbnailUrl seoImageUrl youtubeUrl squareUrl portraitUrl storyUrl landscape43Url
  imageGenerateStatus imageGenerateError imageGeneratedAt images { kind url width height sizeBytes }
  status showInNavigation navigationOrder publishedAt seoTitle seoDescription createdAt updatedAt authorName
  parent { id title slug }
`;

const BLOG_PAGES_ACCESS_QUERY = gql`
  query BlogPagesFindAccess { blogPagesFindAccess }
`;

const PAGE_ONE_QUERY = gql`
  query BlogPagesFindOne($id: ID!, $isDeleted: Boolean) {
    blogPagesFindOne(id: $id, isDeleted: $isDeleted) { ${PAGE_FIELDS} }
  }
`;

const PAGE_LIST_QUERY = gql`
  query BlogPagesFindAllPaginated($paginationInput: BlogPagePaginationInput) {
    blogPagesFindAllPaginated(paginationInput: $paginationInput) {
      data { ${PAGE_FIELDS} }
      total page limit totalPages hasNextPage hasPreviousPage
    }
  }
`;

const PAGE_CREATE_WITH_IMAGE = gql`
  mutation BlogPagesCreateWithImage($blogPageCreateInput: BlogPageCreateInput!, $file: Upload) {
    blogPagesCreateWithImage(blogPageCreateInput: $blogPageCreateInput, file: $file) { id }
  }
`;

const PAGE_UPDATE_WITH_IMAGE = gql`
  mutation BlogPagesUpdateWithImage($id: ID!, $blogPageUpdateInput: BlogPageUpdateInput!, $removeImage: Boolean!, $file: Upload) {
    blogPagesUpdateWithImage(id: $id, blogPageUpdateInput: $blogPageUpdateInput, removeImage: $removeImage, file: $file) { id }
  }
`;

const PAGE_PUBLISH = gql`mutation BlogPagesPublish($id: ID!) { blogPagesPublish(id: $id) { id } }`;
const PAGE_UNPUBLISH = gql`mutation BlogPagesUnpublish($id: ID!) { blogPagesUnpublish(id: $id) { id } }`;
const PAGE_IMAGES_GENERATE = gql`mutation BlogPagesImagesGenerate($ids: [ID!]!) { blogPagesImagesGenerate(ids: $ids) { queuedCount skippedCount } }`;
const PAGE_DELETE = gql`mutation BlogPagesDelete($id: ID!) { blogPagesDelete(id: $id) }`;
const PAGE_RESTORE = gql`mutation BlogPagesRestore($id: ID!) { blogPagesRestore(id: $id) { id } }`;
const PAGE_GENERATE_SEO = gql`mutation BlogPagesGenerateSeo($title: String!, $content: String!) { blogPagesGenerateSeo(title: $title, content: $content) { seoTitle seoDescription } }`;

export const getBlogPagesAccess = () => gqlQuery<{ blogPagesFindAccess: boolean }>(BLOG_PAGES_ACCESS_QUERY);

export const getBlogPagesPaginated = (paginationInput: Record<string, unknown>) =>
  gqlQuery<{
    blogPagesFindAllPaginated: {
      data: BlogPageRow[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPreviousPage: boolean;
    };
  }>(PAGE_LIST_QUERY, { paginationInput });

export const getBlogPageById = (id: string, isDeleted = false) =>
  gqlQuery<{ blogPagesFindOne: BlogPageRow | null }>(PAGE_ONE_QUERY, { id, isDeleted });

export const saveBlogPageWithImage = async (
  id: string | null,
  input: BlogPageInput,
  file: File | null,
  removeImage: boolean,
) => {
  const query = id ? PAGE_UPDATE_WITH_IMAGE : PAGE_CREATE_WITH_IMAGE;
  const variables = id
    ? { id, blogPageUpdateInput: input, removeImage, file: null }
    : { blogPageCreateInput: input, file: null };
  type Result = { blogPagesCreateWithImage?: { id: string }; blogPagesUpdateWithImage?: { id: string } };
  if (!file) return gqlMutation<Result>(query, variables);
  const { endpoint, accessToken } = endpointAndToken();
  return gqlMultipartMutate<Result>({ endpoint, accessToken, query, variables, file, fileMapPath: 'variables.file' });
};

export const generateBlogPageSeo = (title: string, content: string) =>
  gqlMutation<{ blogPagesGenerateSeo: { seoTitle: string; seoDescription: string } }>(PAGE_GENERATE_SEO, { title, content });

export const publishBlogPageById = (id: string) =>
  gqlMutation<{ blogPagesPublish: { id: string } | null }>(PAGE_PUBLISH, { id });
export const unpublishBlogPageById = (id: string) =>
  gqlMutation<{ blogPagesUnpublish: { id: string } | null }>(PAGE_UNPUBLISH, { id });
export const generateBlogPageImages = (ids: string[]) =>
  gqlMutation<{ blogPagesImagesGenerate: { queuedCount: number; skippedCount: number } }>(PAGE_IMAGES_GENERATE, { ids });
export const deleteBlogPageById = (id: string) =>
  gqlMutation<{ blogPagesDelete: boolean }>(PAGE_DELETE, { id });
export const restoreBlogPageById = (id: string) =>
  gqlMutation<{ blogPagesRestore: { id: string } | null }>(PAGE_RESTORE, { id });

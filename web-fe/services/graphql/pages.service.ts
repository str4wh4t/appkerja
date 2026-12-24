import { gql } from '@apollo/client/core';
import { gqlMutation, gqlQuery } from './client';
import { gqlMultipartMutate } from './multipart-mutate';

export type CmsPageStatus = 'draft' | 'scheduled' | 'published' | 'archived';

export type CmsPageRow = {
  id: string;
  tenantId: string;
  parentId?: string | null;
  authorUserId: string;
  title: string;
  slug: string;
  path: string;
  content: string;
  imageUrl?: string | null;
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
  status: CmsPageStatus;
  publishedAt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  createdAt: string;
  updatedAt: string;
  authorName?: string | null;
  parent?: { id: string; title: string; slug: string; path?: string } | null;
};

export type CmsPageInput = {
  title: string;
  slug?: string;
  parentId?: string | null;
  content: string;
  status?: CmsPageStatus;
  publishedAt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
};

const endpointAndToken = () => ({
  endpoint: String(useRuntimeConfig().public.graphqlEndpoint ?? '').trim(),
  accessToken: import.meta.client ? localStorage.getItem('accessToken') : null,
});

const PAGE_FIELDS = `
  id tenantId parentId authorUserId title slug path content imageUrl thumbnailUrl seoImageUrl youtubeUrl squareUrl portraitUrl storyUrl
  imageGenerateStatus imageGenerateError imageGeneratedAt images { kind url width height sizeBytes }
  status publishedAt seoTitle seoDescription createdAt updatedAt authorName
  parent { id title slug }
`;

const CMS_ACCESS_QUERY = gql`
  query PagesFindCmsAccess { pagesFindCmsAccess }
`;

const PAGE_ONE_QUERY = gql`
  query PagesFindOne($id: ID!, $isDeleted: Boolean) {
    pagesFindOne(id: $id, isDeleted: $isDeleted) { ${PAGE_FIELDS} }
  }
`;

const PAGE_LIST_QUERY = gql`
  query PagesFindAllPaginated($paginationInput: PagePaginationInput) {
    pagesFindAllPaginated(paginationInput: $paginationInput) {
      data { ${PAGE_FIELDS} }
      total page limit totalPages hasNextPage hasPreviousPage
    }
  }
`;

const PAGE_CREATE_WITH_IMAGE = gql`
  mutation PagesCreateWithImage($pageCreateInput: PageCreateInput!, $file: Upload) {
    pagesCreateWithImage(pageCreateInput: $pageCreateInput, file: $file) { id }
  }
`;

const PAGE_UPDATE_WITH_IMAGE = gql`
  mutation PagesUpdateWithImage($id: ID!, $pageUpdateInput: PageUpdateInput!, $removeImage: Boolean!, $file: Upload) {
    pagesUpdateWithImage(id: $id, pageUpdateInput: $pageUpdateInput, removeImage: $removeImage, file: $file) { id }
  }
`;

const PAGE_PUBLISH = gql`mutation PagesPublish($id: ID!) { pagesPublish(id: $id) { id } }`;
const PAGE_UNPUBLISH = gql`mutation PagesUnpublish($id: ID!) { pagesUnpublish(id: $id) { id } }`;
const PAGE_IMAGES_GENERATE = gql`mutation PagesImagesGenerate($ids: [ID!]!) { pagesImagesGenerate(ids: $ids) { queuedCount skippedCount } }`;
const PAGE_DELETE = gql`mutation PagesDelete($id: ID!) { pagesDelete(id: $id) }`;
const PAGE_RESTORE = gql`mutation PagesRestore($id: ID!) { pagesRestore(id: $id) { id } }`;
const PAGE_GENERATE_SEO = gql`mutation PagesGenerateSeo($title: String!, $content: String!) { pagesGenerateSeo(title: $title, content: $content) { seoTitle seoDescription } }`;

export const getPagesCmsAccess = () => gqlQuery<{ pagesFindCmsAccess: boolean }>(CMS_ACCESS_QUERY);

export const getPagesPaginated = (paginationInput: Record<string, unknown>) =>
  gqlQuery<{
    pagesFindAllPaginated: {
      data: CmsPageRow[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPreviousPage: boolean;
    };
  }>(PAGE_LIST_QUERY, { paginationInput });

export const getPageById = (id: string, isDeleted = false) =>
  gqlQuery<{ pagesFindOne: CmsPageRow | null }>(PAGE_ONE_QUERY, { id, isDeleted });

export const savePageWithImage = async (
  id: string | null,
  input: CmsPageInput,
  file: File | null,
  removeImage: boolean,
) => {
  const query = id ? PAGE_UPDATE_WITH_IMAGE : PAGE_CREATE_WITH_IMAGE;
  const variables = id
    ? { id, pageUpdateInput: input, removeImage, file: null }
    : { pageCreateInput: input, file: null };
  type Result = { pagesCreateWithImage?: { id: string }; pagesUpdateWithImage?: { id: string } };
  if (!file) return gqlMutation<Result>(query, variables);
  const { endpoint, accessToken } = endpointAndToken();
  return gqlMultipartMutate<Result>({ endpoint, accessToken, query, variables, file, fileMapPath: 'variables.file' });
};

export const generatePageSeo = (title: string, content: string) =>
  gqlMutation<{ pagesGenerateSeo: { seoTitle: string; seoDescription: string } }>(PAGE_GENERATE_SEO, { title, content });

export const publishPageById = (id: string) =>
  gqlMutation<{ pagesPublish: { id: string } | null }>(PAGE_PUBLISH, { id });
export const unpublishPageById = (id: string) =>
  gqlMutation<{ pagesUnpublish: { id: string } | null }>(PAGE_UNPUBLISH, { id });
export const generatePageImages = (ids: string[]) =>
  gqlMutation<{ pagesImagesGenerate: { queuedCount: number; skippedCount: number } }>(PAGE_IMAGES_GENERATE, { ids });
export const deletePageById = (id: string) =>
  gqlMutation<{ pagesDelete: boolean }>(PAGE_DELETE, { id });
export const restorePageById = (id: string) =>
  gqlMutation<{ pagesRestore: { id: string } | null }>(PAGE_RESTORE, { id });

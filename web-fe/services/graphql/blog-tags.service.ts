import { gql } from "@apollo/client/core";
import { gqlMutation, gqlQuery } from "./client";

export type BlogTagRow = {
  id: string;
  tenantId: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
};

const TAG_FIELDS = `
  id
  tenantId
  name
  slug
  createdAt
  updatedAt
`;

const TAGS_PAGINATED_QUERY = gql`
  query BlogTagsFindAllPaginated($paginationInput: BlogTagPaginationInput) {
    blogTagsFindAllPaginated(paginationInput: $paginationInput) {
      data { ${TAG_FIELDS} }
      total
      page
      limit
      totalPages
      hasNextPage
    }
  }
`;

const TAG_ONE_QUERY = gql`
  query BlogTagsFindOne($id: ID!, $isDeleted: Boolean) {
    blogTagsFindOne(id: $id, isDeleted: $isDeleted) {
      ${TAG_FIELDS}
    }
  }
`;

const TAG_CREATE_MUTATION = gql`
  mutation BlogTagsCreate($blogTagCreateInput: BlogTagCreateInput!) {
    blogTagsCreate(blogTagCreateInput: $blogTagCreateInput) {
      id
      name
      slug
    }
  }
`;

const TAG_UPDATE_MUTATION = gql`
  mutation BlogTagsUpdate($id: ID!, $blogTagUpdateInput: BlogTagUpdateInput!) {
    blogTagsUpdate(id: $id, blogTagUpdateInput: $blogTagUpdateInput) {
      id
      name
      slug
    }
  }
`;

const TAG_DELETE_MUTATION = gql`
  mutation BlogTagsDelete($id: ID!) {
    blogTagsDelete(id: $id)
  }
`;

const TAG_RESTORE_MUTATION = gql`
  mutation BlogTagsRestore($id: ID!) {
    blogTagsRestore(id: $id) {
      id
      name
    }
  }
`;

export const getBlogTagsPaginated = async (
  page: number,
  limit: number,
  search?: string,
  sortBy?: string,
  descending?: boolean,
  isDeleted?: boolean,
) => {
  return gqlQuery<{
    blogTagsFindAllPaginated: {
      data: BlogTagRow[];
      total: number;
    };
  }>(TAGS_PAGINATED_QUERY, {
    paginationInput: {
      page,
      limit,
      search: search || undefined,
      sortBy: sortBy || undefined,
      descending,
      isDeleted: Boolean(isDeleted),
    },
  });
};

export const getBlogTagById = async (id: string, isDeleted = false) => {
  return gqlQuery<{ blogTagsFindOne: BlogTagRow | null }>(TAG_ONE_QUERY, {
    id,
    isDeleted,
  });
};

export const createBlogTag = async (input: { name: string; slug?: string }) => {
  return gqlMutation(TAG_CREATE_MUTATION, { blogTagCreateInput: input });
};

export const updateBlogTagById = async (
  id: string,
  input: { name?: string; slug?: string },
) => {
  return gqlMutation(TAG_UPDATE_MUTATION, { id, blogTagUpdateInput: input });
};

export const deleteBlogTagById = async (id: string) => {
  return gqlMutation(TAG_DELETE_MUTATION, { id });
};

export const restoreBlogTagById = async (id: string) => {
  return gqlMutation(TAG_RESTORE_MUTATION, { id });
};

import { gql } from "@apollo/client/core";
import { gqlMutation, gqlQuery } from "./client";

export type BlogCategoryRow = {
  id: string;
  tenantId: string;
  name: string;
  slug: string;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
};

const CATEGORY_FIELDS = `
  id
  tenantId
  name
  slug
  description
  createdAt
  updatedAt
`;

const CATEGORIES_PAGINATED_QUERY = gql`
  query BlogCategoriesFindAllPaginated($paginationInput: BlogCategoryPaginationInput) {
    blogCategoriesFindAllPaginated(paginationInput: $paginationInput) {
      data { ${CATEGORY_FIELDS} }
      total
      page
      limit
      totalPages
      hasNextPage
    }
  }
`;

const CATEGORY_ONE_QUERY = gql`
  query BlogCategoriesFindOne($id: ID!, $isDeleted: Boolean) {
    blogCategoriesFindOne(id: $id, isDeleted: $isDeleted) {
      ${CATEGORY_FIELDS}
    }
  }
`;

const CATEGORY_CREATE_MUTATION = gql`
  mutation BlogCategoriesCreate($blogCategoryCreateInput: BlogCategoryCreateInput!) {
    blogCategoriesCreate(blogCategoryCreateInput: $blogCategoryCreateInput) {
      id
      name
      slug
    }
  }
`;

const CATEGORY_UPDATE_MUTATION = gql`
  mutation BlogCategoriesUpdate($id: ID!, $blogCategoryUpdateInput: BlogCategoryUpdateInput!) {
    blogCategoriesUpdate(id: $id, blogCategoryUpdateInput: $blogCategoryUpdateInput) {
      id
      name
      slug
    }
  }
`;

const CATEGORY_DELETE_MUTATION = gql`
  mutation BlogCategoriesDelete($id: ID!) {
    blogCategoriesDelete(id: $id)
  }
`;

const CATEGORY_RESTORE_MUTATION = gql`
  mutation BlogCategoriesRestore($id: ID!) {
    blogCategoriesRestore(id: $id) {
      id
      name
    }
  }
`;

export const getBlogCategoriesPaginated = async (
  page: number,
  limit: number,
  search?: string,
  sortBy?: string,
  descending?: boolean,
  isDeleted?: boolean,
) => {
  return gqlQuery<{
    blogCategoriesFindAllPaginated: {
      data: BlogCategoryRow[];
      total: number;
    };
  }>(CATEGORIES_PAGINATED_QUERY, {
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

export const getBlogCategoryById = async (id: string, isDeleted = false) => {
  return gqlQuery<{ blogCategoriesFindOne: BlogCategoryRow | null }>(CATEGORY_ONE_QUERY, {
    id,
    isDeleted,
  });
};

export const createBlogCategory = async (input: {
  name: string;
  slug?: string;
  description?: string;
}) => {
  return gqlMutation(CATEGORY_CREATE_MUTATION, { blogCategoryCreateInput: input });
};

export const updateBlogCategoryById = async (
  id: string,
  input: { name?: string; slug?: string; description?: string | null },
) => {
  return gqlMutation(CATEGORY_UPDATE_MUTATION, {
    id,
    blogCategoryUpdateInput: input,
  });
};

export const deleteBlogCategoryById = async (id: string) => {
  return gqlMutation(CATEGORY_DELETE_MUTATION, { id });
};

export const restoreBlogCategoryById = async (id: string) => {
  return gqlMutation(CATEGORY_RESTORE_MUTATION, { id });
};

import { gql } from "@apollo/client/core";
import { gqlMutation, gqlQuery } from "./client";

export type BlogPostCommentStatus = "pending" | "approved";

export type BlogPostCommentRow = {
  id: string;
  tenantId: string;
  blogPostId: string;
  parentId?: string | null;
  authorUserId?: string | null;
  authorName: string;
  authorEmail: string;
  body: string;
  status: BlogPostCommentStatus;
  depth: number;
  ipAddress?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  postTitle?: string | null;
  postSlug?: string | null;
  parentAuthorName?: string | null;
};

const FIELDS = `
  id tenantId blogPostId parentId authorUserId authorName authorEmail body
  status depth ipAddress createdAt updatedAt deletedAt postTitle postSlug parentAuthorName
`;

const LIST = gql`
  query BlogPostCommentsFindAllPaginated($paginationInput: BlogPostCommentPaginationInput) {
    blogPostCommentsFindAllPaginated(paginationInput: $paginationInput) {
      data { ${FIELDS} }
      total page limit totalPages hasNextPage hasPreviousPage
    }
  }
`;

const ONE = gql`
  query BlogPostCommentsFindOne($id: ID!) {
    blogPostCommentsFindOne(id: $id) { ${FIELDS} }
  }
`;

const UPDATE = gql`
  mutation BlogPostCommentsUpdate($blogPostCommentUpdateInput: BlogPostCommentUpdateInput!) {
    blogPostCommentsUpdate(blogPostCommentUpdateInput: $blogPostCommentUpdateInput) { ${FIELDS} }
  }
`;

const APPROVE = gql`
  mutation BlogPostCommentsApprove($id: ID!, $approved: Boolean!) {
    blogPostCommentsApprove(id: $id, approved: $approved) { ${FIELDS} }
  }
`;

const REPLY = gql`
  mutation BlogPostCommentsReply($blogPostCommentReplyInput: BlogPostCommentReplyInput!) {
    blogPostCommentsReply(blogPostCommentReplyInput: $blogPostCommentReplyInput) { ${FIELDS} }
  }
`;

const DELETE = gql`
  mutation BlogPostCommentsDelete($id: ID!) {
    blogPostCommentsDelete(id: $id)
  }
`;

const RESTORE = gql`
  mutation BlogPostCommentsRestore($id: ID!) {
    blogPostCommentsRestore(id: $id) { ${FIELDS} }
  }
`;

const FORCE_DELETE = gql`
  mutation BlogPostCommentsForceDelete($id: ID!) {
    blogPostCommentsForceDelete(id: $id)
  }
`;

export const getBlogPostCommentsPaginated = (
  page = 1,
  limit = 10,
  search?: string,
  status?: BlogPostCommentStatus,
  isDeleted = false,
) =>
  gqlQuery<{
    blogPostCommentsFindAllPaginated: {
      data: BlogPostCommentRow[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPreviousPage: boolean;
    };
  }>(LIST, {
    paginationInput: {
      page,
      limit,
      search: search?.trim() || undefined,
      status: status || undefined,
      isDeleted,
    },
  });

export const getBlogPostCommentById = (id: string) =>
  gqlQuery<{ blogPostCommentsFindOne: BlogPostCommentRow | null }>(ONE, { id });

export const updateBlogPostComment = (id: string, body: string) =>
  gqlMutation<{ blogPostCommentsUpdate: BlogPostCommentRow }>(UPDATE, {
    blogPostCommentUpdateInput: { id, body },
  });

export const approveBlogPostComment = (id: string, approved: boolean) =>
  gqlMutation<{ blogPostCommentsApprove: BlogPostCommentRow }>(APPROVE, {
    id,
    approved,
  });

export const replyBlogPostComment = (parentId: string, body: string) =>
  gqlMutation<{ blogPostCommentsReply: BlogPostCommentRow }>(REPLY, {
    blogPostCommentReplyInput: { parentId, body },
  });

export const deleteBlogPostComment = (id: string) =>
  gqlMutation<{ blogPostCommentsDelete: boolean }>(DELETE, { id });

export const restoreBlogPostComment = (id: string) =>
  gqlMutation<{ blogPostCommentsRestore: BlogPostCommentRow | null }>(RESTORE, { id });

export const forceDeleteBlogPostComment = (id: string) =>
  gqlMutation<{ blogPostCommentsForceDelete: boolean }>(FORCE_DELETE, { id });

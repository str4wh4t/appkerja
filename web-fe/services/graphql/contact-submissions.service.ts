import { gql } from '@apollo/client/core';
import { gqlMutation, gqlQuery } from './client';
export type ContactSubmissionRow = {
  id: string;
  tenantId: string;
  submitterName: string;
  submitterEmail: string;
  subject: string;
  message: string;
  attachmentFileName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
  attachmentDownloadUrl?: string | null;
  repliedAt?: string | null;
  repliedByUserId?: string | null;
  replyBody?: string | null;
  replyEmailStatus?: string | null;
  createdAt: string;
};

const FIELDS = `
  id tenantId submitterName submitterEmail subject message
  attachmentFileName attachmentMimeType attachmentSizeBytes attachmentDownloadUrl
  repliedAt repliedByUserId replyBody replyEmailStatus createdAt
`;

const LIST = gql`
  query ContactSubmissionsFindAllPaginated($paginationInput: ContactSubmissionPaginationInput) {
    contactSubmissionsFindAllPaginated(paginationInput: $paginationInput) {
      data { ${FIELDS} }
      total page limit totalPages hasNextPage hasPreviousPage
    }
  }
`;

const ONE = gql`
  query ContactSubmissionsFindOne($id: ID!) {
    contactSubmissionsFindOne(id: $id) { ${FIELDS} }
  }
`;

const DELETE = gql`
  mutation ContactSubmissionsDelete($id: ID!) {
    contactSubmissionsDelete(id: $id)
  }
`;

const REPLY = gql`
  mutation ContactSubmissionsReply($contactSubmissionReplyInput: ContactSubmissionReplyInput!) {
    contactSubmissionsReply(contactSubmissionReplyInput: $contactSubmissionReplyInput) { ${FIELDS} }
  }
`;

export const getContactSubmissionsPaginated = (page = 1, limit = 10, search?: string) =>
  gqlQuery<{
    contactSubmissionsFindAllPaginated: {
      data: ContactSubmissionRow[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPreviousPage: boolean;
    };
  }>(LIST, { paginationInput: { page, limit, search: search?.trim() || undefined } });

export const getContactSubmissionById = (id: string) =>
  gqlQuery<{ contactSubmissionsFindOne: ContactSubmissionRow | null }>(ONE, { id });

export const deleteContactSubmission = (id: string) =>
  gqlMutation<{ contactSubmissionsDelete: boolean }>(DELETE, { id });

export const replyContactSubmission = (id: string, replyBody: string) =>
  gqlMutation<{ contactSubmissionsReply: ContactSubmissionRow }>(REPLY, {
    contactSubmissionReplyInput: { id, replyBody },
  });
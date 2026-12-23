import { gql } from "@apollo/client/core";
import { gqlMutation, gqlQuery } from "./client";
import { gqlMultipartMutate } from "./multipart-mutate";

export type MessageParty = {
  id: string;
  username: string;
  firstName?: string | null;
  lastName?: string | null;
  fullname?: string | null;
  avatarUrl?: string | null;
};

export type MessageAttachmentRow = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url?: string | null;
};

export type MessageRow = {
  id: string;
  threadId: string;
  tenantId: string;
  senderId: string;
  recipientId: string;
  subject: string;
  body: string;
  status: string;
  readAt?: string | null;
  sentAt?: string | null;
  createdAt: string;
  sender: MessageParty;
  recipient: MessageParty;
  attachments: MessageAttachmentRow[];
};

export type MessageThreadListItem = {
  id: string;
  tenantId: string;
  tenantCode?: string | null;
  tenantName?: string | null;
  subject: string;
  counterpart: MessageParty;
  unreadCount: number;
  canReply: boolean;
  draftId?: string | null;
  updatedAt: string;
};

export type MessageThreadDetail = {
  id: string;
  tenantId: string;
  tenantCode?: string | null;
  tenantName?: string | null;
  subject: string;
  counterpart: MessageParty;
  canReply: boolean;
  messages: MessageRow[];
};

type ThreadsResponse = {
  messagesFindAllPaginated: {
    data: MessageThreadListItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
  };
};

const THREADS_QUERY = gql`
  query MessagesFindAllPaginated($paginationInput: MessageThreadPaginationInput) {
    messagesFindAllPaginated(paginationInput: $paginationInput) {
      data {
        id
        tenantId
        tenantCode
        tenantName
        subject
        counterpart {
          id
          username
          firstName
          lastName
          fullname
          avatarUrl
        }
        unreadCount
        canReply
        draftId
        updatedAt
      }
      total
      page
      limit
      totalPages
      hasNextPage
    }
  }
`;

const ATTACHMENT_LIMITS_QUERY = gql`
  query MessagesAttachmentLimits {
    messagesAttachmentLimits { maxCount maxBytes }
  }
`;

export const getMessageAttachmentLimits = () =>
  gqlQuery<{ messagesAttachmentLimits: { maxCount: number; maxBytes: number } }>(
    ATTACHMENT_LIMITS_QUERY,
  );

const THREAD_QUERY = gql`
  query MessagesFindThread($threadId: ID!) {
    messagesFindThread(threadId: $threadId) {
      id
      tenantId
      tenantCode
      tenantName
      subject
      counterpart {
        id
        username
        firstName
        lastName
        fullname
        avatarUrl
      }
      canReply
      messages {
        id
        threadId
        tenantId
        senderId
        recipientId
        subject
        body
        status
        readAt
        sentAt
        createdAt
        sender {
          id
          username
          fullname
          avatarUrl
        }
        recipient {
          id
          username
          fullname
        }
        attachments {
          id
          fileName
          mimeType
          sizeBytes
          url
        }
      }
    }
  }
`;

const RECIPIENTS_QUERY = gql`
  query MessageRecipientsFindAllPaginated($paginationInput: MessageRecipientPaginationInput) {
    messageRecipientsFindAllPaginated(paginationInput: $paginationInput) {
      data {
        id
        username
        firstName
        lastName
        fullname
        avatarUrl
      }
      total
    }
  }
`;

const SAVE_DRAFT_MUTATION = gql`
  mutation MessagesSaveDraft($messageSaveDraftInput: MessageSaveDraftInput!) {
    messagesSaveDraft(messageSaveDraftInput: $messageSaveDraftInput) {
      id
      threadId
      status
    }
  }
`;

const SEND_MUTATION = gql`
  mutation MessagesSend($messageSendInput: MessageSendInput!) {
    messagesSend(messageSendInput: $messageSendInput) {
      id
      threadId
      status
    }
  }
`;

const DELETE_DRAFT_MUTATION = gql`
  mutation MessagesDeleteDraft($id: ID!) {
    messagesDeleteDraft(id: $id)
  }
`;

const DELETE_DRAFT_ATTACHMENT_MUTATION = gql`
  mutation MessagesDeleteDraftAttachment($id: ID!) {
    messagesDeleteDraftAttachment(id: $id)
  }
`;

const MARK_AS_READ_MUTATION = gql`
  mutation MessagesMarkAsRead($id: ID!) {
    messagesMarkAsRead(id: $id) {
      id
      readAt
    }
  }
`;

export const getMessageThreads = async (
  paginationInput: {
    page: number;
    limit: number;
    search?: string;
    folder: string;
  },
  options?: { silent?: boolean },
) => {
  return gqlQuery<ThreadsResponse>(THREADS_QUERY, { paginationInput }, options);
};

export const getMessageThread = async (
  threadId: string,
  options?: { silent?: boolean },
) => {
  return gqlQuery<{ messagesFindThread: MessageThreadDetail }>(
    THREAD_QUERY,
    { threadId },
    options,
  );
};

export const getMessageRecipients = async (paginationInput: {
  page: number;
  limit: number;
  search?: string;
}) => {
  return gqlQuery<{
    messageRecipientsFindAllPaginated: { data: MessageParty[]; total: number };
  }>(RECIPIENTS_QUERY, { paginationInput });
};

const endpointAndToken = () => {
  const endpoint = String(useRuntimeConfig().public.graphqlEndpoint ?? "").trim();
  const accessToken = import.meta.client
    ? localStorage.getItem("accessToken")
    : null;
  return { endpoint, accessToken };
};

export const saveMessageDraft = async (input: {
  id?: string;
  recipientId: string;
  subject: string;
  body: string;
  files?: File[];
}) => {
  const files = input.files ?? [];
  const payload = {
    id: input.id,
    recipientId: input.recipientId,
    subject: input.subject,
    body: input.body,
    attachments: files.length ? files.map(() => null) : undefined,
  };
  if (!files.length) {
    return gqlMutation(SAVE_DRAFT_MUTATION, {
      messageSaveDraftInput: {
        id: input.id,
        recipientId: input.recipientId,
        subject: input.subject,
        body: input.body,
      },
    });
  }
  const { endpoint, accessToken } = endpointAndToken();
  return gqlMultipartMutate({
    endpoint,
    accessToken,
    query: SAVE_DRAFT_MUTATION,
    variables: { messageSaveDraftInput: payload },
    files,
    fileMapPaths: files.map(
      (_, index) => `variables.messageSaveDraftInput.attachments.${index}`,
    ),
  });
};

export const sendMessage = async (input: {
  draftId?: string;
  threadId?: string;
  recipientId?: string;
  subject?: string;
  body?: string;
  files?: File[];
}) => {
  const files = input.files ?? [];
  const base = {
    draftId: input.draftId,
    threadId: input.threadId,
    recipientId: input.recipientId,
    subject: input.subject,
    body: input.body,
  };
  if (!files.length) {
    return gqlMutation(SEND_MUTATION, { messageSendInput: base });
  }
  const { endpoint, accessToken } = endpointAndToken();
  return gqlMultipartMutate({
    endpoint,
    accessToken,
    query: SEND_MUTATION,
    variables: {
      messageSendInput: {
        ...base,
        attachments: files.map(() => null),
      },
    },
    files,
    fileMapPaths: files.map(
      (_, index) => `variables.messageSendInput.attachments.${index}`,
    ),
  });
};

export const deleteMessageDraft = async (id: string) => {
  return gqlMutation(DELETE_DRAFT_MUTATION, { id });
};

export const deleteMessageDraftAttachment = async (id: string) => {
  return gqlMutation(DELETE_DRAFT_ATTACHMENT_MUTATION, { id });
};

export const markMessageAsRead = async (id: string) => {
  return gqlMutation<{ messagesMarkAsRead: { id: string; readAt?: string | null } }>(
    MARK_AS_READ_MUTATION,
    { id },
  );
};

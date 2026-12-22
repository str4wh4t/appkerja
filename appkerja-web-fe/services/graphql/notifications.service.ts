import { gql } from "@apollo/client/core";
import { gqlMutation, gqlQuery } from "./client";

export type NotificationRow = {
  id: string;
  type: string;
  title: string;
  body?: string | null;
  sourceType: string;
  sourceId: string;
  tenantId?: string | null;
  actionPath?: string | null;
  readAt?: string | null;
  createdAt: string;
};

const COUNT_QUERY = gql`
  query NotificationsCountUnread {
    notificationsCountUnread
  }
`;

const HISTORY_QUERY = gql`
  query NotificationsFindAllPaginated($paginationInput: NotificationFindAllPaginationInput) {
    notificationsFindAllPaginated(paginationInput: $paginationInput) {
      data {
        id
        type
        title
        body
        sourceType
        sourceId
        tenantId
        actionPath
        readAt
        createdAt
      }
      total
      page
      limit
      totalPages
      hasNextPage
      hasPreviousPage
    }
  }
`;

const MARK_READ_MUTATION = gql`
  mutation NotificationsMarkAsRead($id: ID!) {
    notificationsMarkAsRead(id: $id) {
      id
      readAt
    }
  }
`;

const MARK_ALL_MUTATION = gql`
  mutation NotificationsMarkAllAsRead {
    notificationsMarkAllAsRead
  }
`;

export const getUnreadNotificationCount = async (options?: { silent?: boolean }) => {
  return gqlQuery<{ notificationsCountUnread: number }>(COUNT_QUERY, undefined, options);
};

export const getUnreadNotifications = async () => {
  return gqlQuery<{
    notificationsFindAllPaginated: { data: NotificationRow[]; total: number };
  }>(HISTORY_QUERY, {
    paginationInput: { page: 1, limit: 20, unreadOnly: true },
  });
};

export const getNotificationsPaginated = async (paginationInput: {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
}) => {
  return gqlQuery<{
    notificationsFindAllPaginated: {
      data: NotificationRow[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      hasNextPage: boolean;
      hasPreviousPage: boolean;
    };
  }>(HISTORY_QUERY, { paginationInput });
};

export const markNotificationAsRead = async (id: string) => {
  return gqlMutation(MARK_READ_MUTATION, { id });
};

export const markAllNotificationsAsRead = async () => {
  return gqlMutation(MARK_ALL_MUTATION);
};

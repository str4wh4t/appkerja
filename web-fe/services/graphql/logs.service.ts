import { gql } from "@apollo/client/core";
import { gqlQuery } from "./client";

export type LogFileRow = {
  filename: string;
  kind: string;
  date: string;
  sizeBytes: number;
  modifiedAt?: string | null;
};

export type LogEntryRow = {
  id: string;
  timestamp: string;
  level: string;
  context?: string | null;
  message: string;
  stack?: string | null;
};

export type LogsPaginationInput = {
  filename: string;
  page?: number;
  limit?: number;
  search?: string;
  level?: string;
  descending?: boolean;
};

export type LogsPaginationResult = {
  filename: string;
  data: LogEntryRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type LogsFindFilesResponse = {
  logsFindFiles: LogFileRow[];
};

type LogsFindEntriesPaginatedResponse = {
  logsFindEntriesPaginated: LogsPaginationResult;
};

const LOGS_FIND_FILES_QUERY = gql`
  query LogsFindFiles {
    logsFindFiles {
      filename
      kind
      date
      sizeBytes
      modifiedAt
    }
  }
`;

const LOGS_FIND_ENTRIES_PAGINATED_QUERY = gql`
  query LogsFindEntriesPaginated($paginationInput: LogsPaginationInput) {
    logsFindEntriesPaginated(paginationInput: $paginationInput) {
      filename
      total
      page
      limit
      totalPages
      hasNextPage
      hasPreviousPage
      data {
        id
        timestamp
        level
        context
        message
        stack
      }
    }
  }
`;

export const getLogFiles = async () => {
  return gqlQuery<LogsFindFilesResponse>(LOGS_FIND_FILES_QUERY);
};

export const getLogEntriesPaginated = async (
  paginationInput: LogsPaginationInput,
) => {
  return gqlQuery<LogsFindEntriesPaginatedResponse>(
    LOGS_FIND_ENTRIES_PAGINATED_QUERY,
    { paginationInput },
  );
};

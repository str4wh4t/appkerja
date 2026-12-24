import { gql } from "@apollo/client/core";
import { gqlMutation, gqlQuery } from "./client";

export type JobQueueScheduleRow = {
  key: string;
  name: string;
  pattern?: string | null;
  timezone?: string | null;
  nextRunAt?: string | null;
};

export type JobQueueHistoryRow = {
  id: string;
  name: string;
  state: string;
  processedAt?: string | null;
  finishedAt?: string | null;
  failedReason?: string | null;
};

export type JobQueueCurrentRow = {
  id: string;
  name: string;
  state: string;
  processedAt?: string | null;
};

export type JobQueueMonitorRow = {
  queueName: string;
  schedules: JobQueueScheduleRow[];
  currentJobs: JobQueueCurrentRow[];
  history: JobQueueHistoryRow[];
  waitingCount: number;
  activeCount: number;
  failedCount: number;
  completedCount: number;
};

type JobQueueNamesResponse = {
  jobQueueNames: string[];
};

type JobQueueMonitorResponse = {
  jobQueueMonitor: JobQueueMonitorRow;
};

type JobQueueClearHistoryResponse = {
  jobQueueClearHistory: number;
};

const JOB_QUEUE_NAMES_QUERY = gql`
  query JobQueueNames {
    jobQueueNames
  }
`;

const JOB_QUEUE_MONITOR_QUERY = gql`
  query JobQueueMonitor($queueName: String!) {
    jobQueueMonitor(queueName: $queueName) {
      queueName
      waitingCount
      activeCount
      failedCount
      completedCount
      schedules {
        key
        name
        pattern
        timezone
        nextRunAt
      }
      currentJobs {
        id
        name
        state
        processedAt
      }
      history {
        id
        name
        state
        processedAt
        finishedAt
        failedReason
      }
    }
  }
`;

const JOB_QUEUE_CLEAR_HISTORY_MUTATION = gql`
  mutation JobQueueClearHistory($queueName: String!) {
    jobQueueClearHistory(queueName: $queueName)
  }
`;

export const getJobQueueNames = async () => {
  return gqlQuery<JobQueueNamesResponse>(JOB_QUEUE_NAMES_QUERY);
};

export const getJobQueueMonitor = async (queueName: string) => {
  return gqlQuery<JobQueueMonitorResponse>(JOB_QUEUE_MONITOR_QUERY, {
    queueName,
  });
};

export const clearJobQueueHistory = async (queueName: string) => {
  return gqlMutation<JobQueueClearHistoryResponse>(
    JOB_QUEUE_CLEAR_HISTORY_MUTATION,
    { queueName },
  );
};

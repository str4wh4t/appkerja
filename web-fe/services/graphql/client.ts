import type {
  DocumentNode,
  ObservableQuery,
  OperationVariables,
} from "@apollo/client/core";
import { isAppPolling } from "@/composables/useAppPolling";
import { normalizeGraphQLError } from "./error-handler";

export type GqlRequestOptions = {
  silent?: boolean;
};

export const gqlQuery = async <TData = unknown, TVariables = OperationVariables>(
  query: DocumentNode,
  variables?: TVariables,
  options?: GqlRequestOptions,
): Promise<ObservableQuery.Result<TData>> => {
  const client = useGqlClient();
  try {
    return await client.query<TData, TVariables>({
      query,
      variables,
      fetchPolicy: "no-cache",
      context:
        options?.silent || isAppPolling()
          ? { skipGraphqlLoading: true }
          : undefined,
    });
  } catch (error: any) {
    throw normalizeGraphQLError(error);
  }
};

export const gqlMutation = async <TData = unknown, TVariables = OperationVariables>(
  mutation: DocumentNode,
  variables?: TVariables
) => {
  const client = useGqlClient();
  try {
    return await client.mutate<TData, TVariables>({
      mutation,
      variables,
      context: isAppPolling() ? { skipGraphqlLoading: true } : undefined,
    });
  } catch (error: any) {
    throw normalizeGraphQLError(error);
  }
};

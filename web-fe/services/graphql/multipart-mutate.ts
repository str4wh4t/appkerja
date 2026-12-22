import type { DocumentNode } from "@apollo/client/core";
import { print } from "graphql";
import { isAppPolling } from "@/composables/useAppPolling";
import { normalizeGraphQLError } from "./error-handler";

/**
 * GraphQL multipart request (graphql-upload / Apollo Server).
 * @see https://github.com/jaydenseric/graphql-multipart-request-spec
 */
export async function gqlMultipartMutate<TData = unknown>(params: {
  endpoint: string;
  accessToken: string | null;
  query: DocumentNode;
  variables: Record<string, unknown>;
  file?: File;
  fileMapPath?: string;
  files?: File[];
  fileMapPaths?: string[];
}): Promise<{ data?: TData }> {
  const { endpoint, accessToken, query, variables } = params;
  const skipLoading = isAppPolling();
  const { start, stop } = useGraphqlLoading();
  if (!skipLoading) start();
  const files = params.files ?? (params.file ? [params.file] : []);
  const fileMapPaths =
    params.fileMapPaths ?? (params.fileMapPath ? [params.fileMapPath] : []);
  const form = new FormData();
  form.append(
    "operations",
    JSON.stringify({
      query: print(query),
      variables,
    }),
  );
  const map: Record<string, string[]> = {};
  files.forEach((_, index) => {
    map[String(index)] = [fileMapPaths[index]];
  });
  form.append("map", JSON.stringify(map));
  files.forEach((file, index) => {
    form.append(String(index), file, file.name);
  });

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: form,
    });

    let json: {
      data?: TData;
      errors?: { message: string; extensions?: Record<string, unknown> }[];
    };
    try {
      json = (await res.json()) as typeof json;
    } catch {
      throw normalizeGraphQLError(new Error(`Invalid JSON response (HTTP ${res.status})`));
    }

    if (json.errors?.length) {
      throw normalizeGraphQLError({ errors: json.errors });
    }
    if (!res.ok) {
      throw normalizeGraphQLError(new Error(`HTTP ${res.status}`));
    }
    return { data: json.data };
  } finally {
    if (!skipLoading) stop();
  }
}

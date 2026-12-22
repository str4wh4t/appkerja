import { GraphQLError, type DocumentNode, type GraphQLSchema } from 'graphql';
import {
  fieldExtensionsEstimator,
  getComplexity,
  simpleEstimator,
  type ComplexityEstimator,
} from 'graphql-query-complexity/cjs';

const estimators: ComplexityEstimator[] = [
  fieldExtensionsEstimator(),
  simpleEstimator({ defaultComplexity: 1 }),
];

export type QueryComplexityInput = {
  schema: GraphQLSchema;
  document: DocumentNode;
  variables?: Record<string, unknown> | null;
  operationName?: string | null;
  maxComplexity: number;
};

/**
 * Hitung kompleksitas setelah operasi ter-resolve, dengan variabel request.
 * Melempar GraphQLError bila melewati batas, atau bila variabel wajib tidak ada.
 */
export function assertQueryWithinComplexity(input: QueryComplexityInput): number {
  const complexity = getComplexity({
    schema: input.schema,
    query: input.document,
    variables: input.variables ?? undefined,
    operationName: input.operationName ?? undefined,
    estimators,
  });
  if (complexity > input.maxComplexity) {
    throw new GraphQLError(
      `Query is too complex: ${complexity}. Maximum allowed complexity: ${input.maxComplexity}`,
    );
  }
  return complexity;
}

/** Plugin Apollo. Kosong di development supaya Playground tidak kena batas. */
export function createQueryComplexityPlugins(
  isDevelopment: boolean,
  maxQueryComplexity: number,
) {
  if (isDevelopment) {
    return [];
  }
  return [
    {
      async requestDidStart() {
        return {
          async didResolveOperation({
            schema,
            document,
            request,
          }: {
            schema: GraphQLSchema;
            document: DocumentNode;
            request: {
              variables?: Record<string, unknown> | null;
              operationName?: string | null;
            };
          }) {
            assertQueryWithinComplexity({
              schema,
              document,
              variables: request.variables,
              operationName: request.operationName,
              maxComplexity: maxQueryComplexity,
            });
          },
        };
      },
    },
  ];
}

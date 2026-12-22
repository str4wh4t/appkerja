import { describe, expect, it } from 'bun:test';
import { buildSchema, parse } from 'graphql';
import {
  assertQueryWithinComplexity,
  createQueryComplexityPlugins,
} from './query-complexity.js';

const schema = buildSchema(`
  type Query {
    echo(value: String!): String
    ping: String
  }
`);

const loginLike = parse(`
  query AuthLogin($value: String!) {
    echo(value: $value)
  }
`);

describe('assertQueryWithinComplexity', () => {
  it('accepts a required variable when the request actually sent it', () => {
    const complexity = assertQueryWithinComplexity({
      schema,
      document: loginLike,
      variables: { value: 'secret' },
      operationName: 'AuthLogin',
      maxComplexity: 500,
    });
    expect(complexity).toBeGreaterThan(0);
    expect(complexity).toBeLessThanOrEqual(500);
  });

  it('rejects a required variable that was not provided', () => {
    expect(() =>
      assertQueryWithinComplexity({
        schema,
        document: loginLike,
        variables: {},
        operationName: 'AuthLogin',
        maxComplexity: 500,
      }),
    ).toThrow(/was not provided/);
  });

  it('rejects a query above the configured maximum', () => {
    const fields = Array.from({ length: 8 }, (_, index) => `a${index}: ping`).join(
      '\n',
    );
    const document = parse(`query Wide { ${fields} }`);
    expect(() =>
      assertQueryWithinComplexity({
        schema,
        document,
        variables: {},
        maxComplexity: 3,
      }),
    ).toThrow(/Query is too complex: \d+\. Maximum allowed complexity: 3/);
  });
});

describe('createQueryComplexityPlugins', () => {
  it('stays off in development', () => {
    expect(createQueryComplexityPlugins(true, 500)).toEqual([]);
  });

  it('checks the real request variables outside development', async () => {
    const [plugin] = createQueryComplexityPlugins(false, 500);
    const hooks = await plugin.requestDidStart();
    await expect(
      hooks.didResolveOperation({
        schema,
        document: loginLike,
        request: {
          variables: { value: 'secret' },
          operationName: 'AuthLogin',
        },
      }),
    ).resolves.toBeUndefined();
  });
});

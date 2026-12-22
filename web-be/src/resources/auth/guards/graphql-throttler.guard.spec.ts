import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { INestApplication } from '@nestjs/common';
import { Query, Resolver } from '@nestjs/graphql';
import { Test } from '@nestjs/testing';
import { Throttle, ThrottlerModule } from '@nestjs/throttler';
import { UseGuards } from '@nestjs/common';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { GraphQLModule } from '@nestjs/graphql';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { GraphqlThrottlerGuard } from './graphql-throttler.guard.js';

@Resolver()
class ProbeResolver {
  @Query(() => String)
  open(): string {
    return 'open';
  }

  @Query(() => String)
  @UseGuards(GraphqlThrottlerGuard)
  @Throttle({ default: { limit: 2, ttl: 60_000 } })
  limited(): string {
    return 'limited';
  }
}

async function postGraphql(
  app: INestApplication,
  query: string,
  ip: string,
) {
  const fastify = (app as NestFastifyApplication).getHttpAdapter().getInstance();
  const response = await fastify.inject({
    method: 'POST',
    url: '/graphql',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
    },
    payload: JSON.stringify({ query }),
  });
  return {
    status: response.statusCode,
    body: response.json() as {
      data?: Record<string, string | null>;
      errors?: { message: string }[];
    },
  };
}

describe('GraphqlThrottlerGuard', () => {
  const guard = Object.create(
    GraphqlThrottlerGuard.prototype,
  ) as GraphqlThrottlerGuard;

  it('tracks a signed-in user by id', async () => {
    await expect(
      guard['getTracker']({ user: { id: 'user-1' }, ip: '10.0.0.8' }),
    ).resolves.toBe('user:user-1');
  });

  it('tracks an anonymous request by client IP', async () => {
    await expect(guard['getTracker']({ ip: '203.0.113.9' })).resolves.toBe(
      '203.0.113.9',
    );
    await expect(
      guard['getTracker']({
        headers: { 'x-forwarded-for': '198.51.100.4, 10.0.0.1' },
      }),
    ).resolves.toBe('198.51.100.4');
  });
});

describe('auth-only throttling', () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 2 }]),
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
          path: '/graphql',
          csrfPrevention: false,
        }),
      ],
      providers: [ProbeResolver, GraphqlThrottlerGuard],
    }).compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter({ trustProxy: true }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('does not limit a query that has no auth guard', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await postGraphql(app, '{ open }', '203.0.113.20');
      expect(response.status).toBe(200);
      expect(response.body.errors).toBeUndefined();
      expect(response.body.data?.open).toBe('open');
    }
  });

  it('blocks the third call to a guarded operation from the same IP', async () => {
    const ip = '203.0.113.30';
    const first = await postGraphql(app, '{ limited }', ip);
    const second = await postGraphql(app, '{ limited }', ip);
    const third = await postGraphql(app, '{ limited }', ip);

    expect(first.body.data?.limited).toBe('limited');
    expect(second.body.data?.limited).toBe('limited');
    expect(third.body.errors?.[0]?.message ?? '').toMatch(/Throttler/i);
  });

  it('keeps a separate bucket for another IP', async () => {
    const response = await postGraphql(app, '{ limited }', '203.0.113.40');
    expect(response.body.errors).toBeUndefined();
    expect(response.body.data?.limited).toBe('limited');
  });
});

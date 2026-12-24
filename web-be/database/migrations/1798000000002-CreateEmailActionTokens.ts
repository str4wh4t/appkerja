import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEmailActionTokens1798000000002 implements MigrationInterface {
  name = 'CreateEmailActionTokens1798000000002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "public"."email_action_tokens" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "purpose" varchar(32) NOT NULL,
        "tokenHash" varchar(64) NOT NULL,
        "expiresAt" timestamptz NOT NULL,
        "consumedAt" timestamptz NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "email_action_tokens_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "email_action_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE,
        CONSTRAINT "email_action_tokens_purpose_chk" CHECK ("purpose" IN ('activation', 'verification', 'password_reset')),
        CONSTRAINT "email_action_tokens_tokenHash_key" UNIQUE ("tokenHash")
      )
    `);
    await queryRunner.query(`CREATE INDEX "email_action_tokens_userId_purpose_consumedAt_idx" ON "public"."email_action_tokens" ("userId", "purpose", "consumedAt")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."email_action_tokens"`);
  }
}

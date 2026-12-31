import { MigrationInterface, QueryRunner } from 'typeorm';

export class BlogPostComments1800000000000 implements MigrationInterface {
  name = 'BlogPostComments1800000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "public"."blog_posts"
        ADD COLUMN IF NOT EXISTS "commentsEnabled" boolean NOT NULL DEFAULT true
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "public"."blog_post_comments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "blogPostId" uuid NOT NULL,
        "parentId" uuid,
        "authorUserId" uuid,
        "authorName" varchar(200) NOT NULL,
        "authorEmail" varchar(255) NOT NULL,
        "body" varchar(2000) NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'pending',
        "depth" int NOT NULL,
        "ipAddress" varchar(45),
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMPTZ,
        CONSTRAINT "PK_blog_post_comments" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_blog_post_comments_status"
          CHECK ("status" IN ('pending', 'approved')),
        CONSTRAINT "CHK_blog_post_comments_depth"
          CHECK ("depth" >= 1),
        CONSTRAINT "FK_blog_post_comments_tenant"
          FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_blog_post_comments_post"
          FOREIGN KEY ("blogPostId") REFERENCES "public"."blog_posts"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_blog_post_comments_parent"
          FOREIGN KEY ("parentId") REFERENCES "public"."blog_post_comments"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_blog_post_comments_author"
          FOREIGN KEY ("authorUserId") REFERENCES "public"."users"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_blog_post_comments_tenant_created"
        ON "public"."blog_post_comments" ("tenantId", "createdAt" DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_blog_post_comments_post_status"
        ON "public"."blog_post_comments" ("blogPostId", "status")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_blog_post_comments_parent"
        ON "public"."blog_post_comments" ("parentId")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_post_comments"`);
    await queryRunner.query(`
      ALTER TABLE "public"."blog_posts"
        DROP COLUMN IF EXISTS "commentsEnabled"
    `);
  }
}

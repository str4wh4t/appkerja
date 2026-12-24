import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCmsPages1798000000000 implements MigrationInterface {
  name = 'CreateCmsPages1798000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "public"."pages" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "tenantId" uuid NOT NULL,
        "parentId" uuid NULL,
        "authorUserId" uuid NOT NULL,
        "title" varchar(200) NOT NULL,
        "slug" varchar(180) NOT NULL,
        "content" jsonb NOT NULL,
        "imageUrl" varchar(500) NULL,
        "status" varchar(20) NOT NULL DEFAULT 'draft',
        "publishedAt" timestamptz NULL,
        "seoTitle" varchar(200) NULL,
        "seoDescription" varchar(300) NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        "deletedAt" timestamptz NULL,
        CONSTRAINT "pages_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "pages_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "pages_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "public"."pages"("id") ON DELETE RESTRICT,
        CONSTRAINT "pages_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "public"."users"("id") ON DELETE RESTRICT,
        CONSTRAINT "pages_status_check" CHECK ("status" IN ('draft', 'scheduled', 'published', 'archived'))
      )
    `);
    await queryRunner.query(`CREATE INDEX "pages_tenantId_idx" ON "public"."pages" ("tenantId")`);
    await queryRunner.query(`CREATE INDEX "pages_parentId_idx" ON "public"."pages" ("parentId")`);
    await queryRunner.query(`CREATE INDEX "pages_authorUserId_idx" ON "public"."pages" ("authorUserId")`);
    await queryRunner.query(`CREATE INDEX "pages_deletedAt_idx" ON "public"."pages" ("deletedAt")`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "pages_tenant_parent_slug_key"
      ON "public"."pages" ("tenantId", COALESCE("parentId", '00000000-0000-0000-0000-000000000000'::uuid), "slug")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."pages"`);
  }
}

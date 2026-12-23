import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * CMS blogs for the default tenant: categories, tags, posts, post-tag links,
 * and blog image rows.
 */
export class CreateBlogCms1766400000000 implements MigrationInterface {
  name = 'CreateBlogCms1766400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "public"."blog_categories" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "name" varchar(100) NOT NULL,
        "slug" varchar(120) NOT NULL,
        "description" text,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMPTZ,
        "parentId" uuid,
        "isDefault" boolean NOT NULL DEFAULT false,
        CONSTRAINT "blog_categories_tenantId_fkey"
          FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "blog_categories_parent_fkey"
          FOREIGN KEY ("parentId") REFERENCES "public"."blog_categories"("id") ON DELETE RESTRICT,
        CONSTRAINT "blog_categories_tenant_slug_key" UNIQUE ("tenantId", "slug")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_categories_tenantId_idx" ON "public"."blog_categories" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "blog_categories_one_default_per_tenant"
      ON "public"."blog_categories" ("tenantId") WHERE "isDefault"
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."blog_tags" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "name" varchar(80) NOT NULL,
        "slug" varchar(100) NOT NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMPTZ,
        CONSTRAINT "blog_tags_tenantId_fkey"
          FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "blog_tags_tenant_slug_key" UNIQUE ("tenantId", "slug")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_tags_tenantId_idx" ON "public"."blog_tags" ("tenantId")
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."blogs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "categoryId" uuid NOT NULL,
        "authorUserId" uuid NOT NULL,
        "title" varchar(200) NOT NULL,
        "slug" varchar(180) NOT NULL,
        "excerpt" varchar(500),
        "content" jsonb NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'draft',
        "featured" boolean NOT NULL DEFAULT false,
        "publishedAt" TIMESTAMPTZ,
        "seoTitle" varchar(200),
        "seoDescription" varchar(300),
        "imageUrl" varchar(500),
        "imageGenerateStatus" varchar(20) NOT NULL DEFAULT 'idle',
        "imageGenerateError" varchar(500),
        "imageGeneratedAt" TIMESTAMPTZ,
        "imageGenerateJobId" varchar(80),
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMPTZ,
        CONSTRAINT "blogs_tenantId_fkey"
          FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "blogs_categoryId_fkey"
          FOREIGN KEY ("categoryId") REFERENCES "public"."blog_categories"("id") ON DELETE RESTRICT,
        CONSTRAINT "blogs_authorUserId_fkey"
          FOREIGN KEY ("authorUserId") REFERENCES "public"."users"("id") ON DELETE RESTRICT,
        CONSTRAINT "blogs_tenant_slug_key" UNIQUE ("tenantId", "slug"),
        CONSTRAINT "blogs_status_chk" CHECK ("status" IN ('draft', 'scheduled', 'published', 'archived')),
        CONSTRAINT "blogs_imageGenerateStatus_chk" CHECK ("imageGenerateStatus" IN ('idle', 'queued', 'running', 'completed', 'failed'))
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "blogs_tenantId_idx" ON "public"."blogs" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX "blogs_categoryId_idx" ON "public"."blogs" ("categoryId")
    `);
    await queryRunner.query(`
      CREATE INDEX "blogs_authorUserId_idx" ON "public"."blogs" ("authorUserId")
    `);
    await queryRunner.query(`
      CREATE INDEX "blogs_status_publishedAt_idx" ON "public"."blogs" ("status", "publishedAt")
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."blog_images" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "blogId" uuid NOT NULL,
        "kind" varchar(40) NOT NULL,
        "url" varchar(500) NOT NULL,
        "width" integer,
        "height" integer,
        "sizeBytes" integer,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "blog_images_blogId_fkey"
          FOREIGN KEY ("blogId") REFERENCES "public"."blogs"("id") ON DELETE CASCADE,
        CONSTRAINT "blog_images_blog_kind_key" UNIQUE ("blogId", "kind")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_images_blogId_idx" ON "public"."blog_images" ("blogId")
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."blog_post_tags" (
        "blogId" uuid NOT NULL,
        "tagId" uuid NOT NULL,
        CONSTRAINT "blog_post_tags_pkey" PRIMARY KEY ("blogId", "tagId"),
        CONSTRAINT "blog_post_tags_blogId_fkey"
          FOREIGN KEY ("blogId") REFERENCES "public"."blogs"("id") ON DELETE CASCADE,
        CONSTRAINT "blog_post_tags_tagId_fkey"
          FOREIGN KEY ("tagId") REFERENCES "public"."blog_tags"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_post_tags_tagId_idx" ON "public"."blog_post_tags" ("tagId")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_post_tags"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_images"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blogs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_tags"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_categories"`);
  }
}

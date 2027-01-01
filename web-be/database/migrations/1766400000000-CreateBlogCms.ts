import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Blog schema: categories, tags, posts, pages, and their image/tag relations.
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
        CONSTRAINT "blog_tags_tenantId_fkey"
          FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "blog_tags_tenant_slug_key" UNIQUE ("tenantId", "slug")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_tags_tenantId_idx" ON "public"."blog_tags" ("tenantId")
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."blog_posts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "blogCategoryId" uuid NOT NULL,
        "authorUserId" uuid NOT NULL,
        "title" varchar(200) NOT NULL,
        "slug" varchar(180) NOT NULL,
        "excerpt" varchar(500),
        "content" jsonb NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'draft',
        "featured" boolean NOT NULL DEFAULT false,
        "commentsEnabled" boolean NOT NULL DEFAULT true,
        "publishedAt" TIMESTAMPTZ,
        "seoTitle" varchar(200),
        "seoDescription" varchar(300),
        "imageUrl" varchar(500),
        "imageAlt" varchar(500),
        "imageGenerateStatus" varchar(20) NOT NULL DEFAULT 'idle',
        "imageGenerateError" varchar(500),
        "imageGeneratedAt" TIMESTAMPTZ,
        "imageGenerateJobId" varchar(80),
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMPTZ,
        CONSTRAINT "blog_posts_tenantId_fkey"
          FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "blog_posts_blogCategoryId_fkey"
          FOREIGN KEY ("blogCategoryId") REFERENCES "public"."blog_categories"("id") ON DELETE RESTRICT,
        CONSTRAINT "blog_posts_authorUserId_fkey"
          FOREIGN KEY ("authorUserId") REFERENCES "public"."users"("id") ON DELETE RESTRICT,
        CONSTRAINT "blog_posts_tenant_slug_key" UNIQUE ("tenantId", "slug"),
        CONSTRAINT "blog_posts_status_chk" CHECK ("status" IN ('draft', 'scheduled', 'published', 'archived')),
        CONSTRAINT "blog_posts_imageGenerateStatus_chk" CHECK ("imageGenerateStatus" IN ('idle', 'queued', 'running', 'completed', 'failed'))
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_posts_tenantId_idx" ON "public"."blog_posts" ("tenantId")
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_posts_blogCategoryId_idx" ON "public"."blog_posts" ("blogCategoryId")
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_posts_authorUserId_idx" ON "public"."blog_posts" ("authorUserId")
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_posts_status_publishedAt_idx" ON "public"."blog_posts" ("status", "publishedAt")
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."blog_post_images" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "blogPostId" uuid NOT NULL,
        "kind" varchar(40) NOT NULL,
        "url" varchar(500) NOT NULL,
        "width" integer,
        "height" integer,
        "sizeBytes" integer,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "blog_post_images_blogPostId_fkey"
          FOREIGN KEY ("blogPostId") REFERENCES "public"."blog_posts"("id") ON DELETE CASCADE,
        CONSTRAINT "blog_post_images_blogPost_kind_key" UNIQUE ("blogPostId", "kind")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_post_images_blogPostId_idx" ON "public"."blog_post_images" ("blogPostId")
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."blog_post_tags" (
        "blogPostId" uuid NOT NULL,
        "blogTagId" uuid NOT NULL,
        CONSTRAINT "blog_post_tags_pkey" PRIMARY KEY ("blogPostId", "blogTagId"),
        CONSTRAINT "blog_post_tags_blogPostId_fkey"
          FOREIGN KEY ("blogPostId") REFERENCES "public"."blog_posts"("id") ON DELETE CASCADE,
        CONSTRAINT "blog_post_tags_blogTagId_fkey"
          FOREIGN KEY ("blogTagId") REFERENCES "public"."blog_tags"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "blog_post_tags_blogTagId_idx" ON "public"."blog_post_tags" ("blogTagId")
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."blog_pages" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "parentId" uuid NULL,
        "authorUserId" uuid NOT NULL,
        "title" varchar(200) NOT NULL,
        "slug" varchar(180) NOT NULL,
        "content" jsonb NOT NULL,
        "imageUrl" varchar(500) NULL,
        "imageAlt" varchar(500) NULL,
        "imageGenerateStatus" varchar(20) NOT NULL DEFAULT 'idle',
        "imageGenerateError" varchar(500) NULL,
        "imageGeneratedAt" timestamptz NULL,
        "imageGenerateJobId" varchar(80) NULL,
        "status" varchar(20) NOT NULL DEFAULT 'draft',
        "showInNavigation" boolean NOT NULL DEFAULT false,
        "navigationOrder" int NOT NULL DEFAULT 0,
        "publishedAt" timestamptz NULL,
        "seoTitle" varchar(200) NULL,
        "seoDescription" varchar(300) NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        "deletedAt" timestamptz NULL,
        CONSTRAINT "blog_pages_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "blog_pages_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "blog_pages_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "public"."blog_pages"("id") ON DELETE RESTRICT,
        CONSTRAINT "blog_pages_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "public"."users"("id") ON DELETE RESTRICT,
        CONSTRAINT "blog_pages_status_check" CHECK ("status" IN ('draft', 'scheduled', 'published', 'archived')),
        CONSTRAINT "blog_pages_imageGenerateStatus_chk" CHECK ("imageGenerateStatus" IN ('idle', 'queued', 'running', 'completed', 'failed'))
      )
    `);
    await queryRunner.query(`CREATE INDEX "blog_pages_tenantId_idx" ON "public"."blog_pages" ("tenantId")`);
    await queryRunner.query(`CREATE INDEX "blog_pages_parentId_idx" ON "public"."blog_pages" ("parentId")`);
    await queryRunner.query(`CREATE INDEX "blog_pages_authorUserId_idx" ON "public"."blog_pages" ("authorUserId")`);
    await queryRunner.query(`CREATE INDEX "blog_pages_deletedAt_idx" ON "public"."blog_pages" ("deletedAt")`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "blog_pages_tenant_parent_slug_key"
      ON "public"."blog_pages" ("tenantId", COALESCE("parentId", '00000000-0000-0000-0000-000000000000'::uuid), "slug")
    `);
    await queryRunner.query(`
      CREATE TABLE "public"."blog_page_images" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "blogPageId" uuid NOT NULL,
        "kind" varchar(40) NOT NULL,
        "url" varchar(500) NOT NULL,
        "width" int NULL,
        "height" int NULL,
        "sizeBytes" int NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "blog_page_images_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "blog_page_images_blogPageId_fkey" FOREIGN KEY ("blogPageId") REFERENCES "public"."blog_pages"("id") ON DELETE CASCADE,
        CONSTRAINT "blog_page_images_blogPageId_kind_key" UNIQUE ("blogPageId", "kind")
      )
    `);
    await queryRunner.query(`CREATE INDEX "blog_page_images_blogPageId_idx" ON "public"."blog_page_images" ("blogPageId")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_page_images"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_pages"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_post_tags"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_post_images"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_posts"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_tags"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."blog_categories"`);
  }
}

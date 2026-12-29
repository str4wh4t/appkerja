import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBlogImageAltAndTenantBranding1798200000000 implements MigrationInterface {
  name = 'AddBlogImageAltAndTenantBranding1798200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "public"."blog_posts" ADD COLUMN "imageAlt" varchar(500)`);
    await queryRunner.query(`ALTER TABLE "public"."blog_pages" ADD COLUMN "imageAlt" varchar(500)`);
    await queryRunner.query(`
      ALTER TABLE "public"."tenants"
      ADD COLUMN "siteName" varchar(120),
      ADD COLUMN "siteDescription" varchar(500),
      ADD COLUMN "logoUrl" varchar(2048),
      ADD COLUMN "faviconUrl" varchar(2048),
      ADD COLUMN "brandPrimaryColor" varchar(7),
      ADD COLUMN "siteInstagramHandle" varchar(31),
      ADD COLUMN "siteXHandle" varchar(16),
      ADD COLUMN "siteFacebookHandle" varchar(51),
      ADD COLUMN "siteYouTubeHandle" varchar(31),
      ADD COLUMN "siteTikTokHandle" varchar(25),
      ADD COLUMN "authorDisplayName" varchar(120),
      ADD COLUMN "authorProfileUrl" varchar(2048),
      ADD COLUMN "authorSocialLinks" jsonb NOT NULL DEFAULT '[]'::jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "public"."tenants"
      DROP COLUMN "siteTikTokHandle",
      DROP COLUMN "siteYouTubeHandle",
      DROP COLUMN "siteFacebookHandle",
      DROP COLUMN "siteXHandle",
      DROP COLUMN "siteInstagramHandle",
      DROP COLUMN "authorSocialLinks",
      DROP COLUMN "authorProfileUrl",
      DROP COLUMN "authorDisplayName",
      DROP COLUMN "brandPrimaryColor",
      DROP COLUMN "faviconUrl",
      DROP COLUMN "logoUrl",
      DROP COLUMN "siteDescription",
      DROP COLUMN "siteName"
    `);
    await queryRunner.query(`ALTER TABLE "public"."blog_pages" DROP COLUMN "imageAlt"`);
    await queryRunner.query(`ALTER TABLE "public"."blog_posts" DROP COLUMN "imageAlt"`);
  }
}

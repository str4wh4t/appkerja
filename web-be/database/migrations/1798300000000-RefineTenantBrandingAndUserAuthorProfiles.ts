import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RefineTenantBrandingAndUserAuthorProfiles1798300000000 implements MigrationInterface {
  name = 'RefineTenantBrandingAndUserAuthorProfiles1798300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "public"."tenants"
      DROP COLUMN "faviconUrl",
      DROP COLUMN "brandPrimaryColor",
      DROP COLUMN "authorDisplayName",
      DROP COLUMN "authorProfileUrl",
      DROP COLUMN "authorSocialLinks",
      ADD COLUMN "faviconRenditions" jsonb NOT NULL DEFAULT '[]'::jsonb
    `);
    await queryRunner.query(`
      ALTER TABLE "public"."users"
      ADD COLUMN "authorProfileUrl" varchar(2048),
      ADD COLUMN "authorInstagramHandle" varchar(31),
      ADD COLUMN "authorXHandle" varchar(16),
      ADD COLUMN "authorFacebookHandle" varchar(51),
      ADD COLUMN "authorYouTubeHandle" varchar(31),
      ADD COLUMN "authorTikTokHandle" varchar(25)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "public"."users"
      DROP COLUMN "authorTikTokHandle",
      DROP COLUMN "authorYouTubeHandle",
      DROP COLUMN "authorFacebookHandle",
      DROP COLUMN "authorXHandle",
      DROP COLUMN "authorInstagramHandle",
      DROP COLUMN "authorProfileUrl"
    `);
    await queryRunner.query(`
      ALTER TABLE "public"."tenants"
      DROP COLUMN "faviconRenditions",
      ADD COLUMN "faviconUrl" varchar(2048),
      ADD COLUMN "brandPrimaryColor" varchar(7),
      ADD COLUMN "authorDisplayName" varchar(120),
      ADD COLUMN "authorProfileUrl" varchar(2048),
      ADD COLUMN "authorSocialLinks" jsonb NOT NULL DEFAULT '[]'::jsonb
    `);
  }
}

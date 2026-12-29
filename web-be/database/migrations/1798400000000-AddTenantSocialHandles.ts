import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds tenant social handles for databases that already applied the earlier
 * branding migration before those columns were added to it.
 */
export class AddTenantSocialHandles1798400000000 implements MigrationInterface {
  name = 'AddTenantSocialHandles1798400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "public"."tenants"
      ADD COLUMN IF NOT EXISTS "siteInstagramHandle" varchar(31),
      ADD COLUMN IF NOT EXISTS "siteXHandle" varchar(16),
      ADD COLUMN IF NOT EXISTS "siteFacebookHandle" varchar(51),
      ADD COLUMN IF NOT EXISTS "siteYouTubeHandle" varchar(31),
      ADD COLUMN IF NOT EXISTS "siteTikTokHandle" varchar(25)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "public"."tenants"
      DROP COLUMN IF EXISTS "siteTikTokHandle",
      DROP COLUMN IF EXISTS "siteYouTubeHandle",
      DROP COLUMN IF EXISTS "siteFacebookHandle",
      DROP COLUMN IF EXISTS "siteXHandle",
      DROP COLUMN IF EXISTS "siteInstagramHandle"
    `);
  }
}

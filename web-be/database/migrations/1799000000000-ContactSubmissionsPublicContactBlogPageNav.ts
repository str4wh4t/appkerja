import { MigrationInterface, QueryRunner } from 'typeorm';

export class ContactSubmissionsPublicContactBlogPageNav1799000000000
  implements MigrationInterface
{
  name = 'ContactSubmissionsPublicContactBlogPageNav1799000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "public"."tenants"
        ADD COLUMN IF NOT EXISTS "publicContactPhone" varchar(50),
        ADD COLUMN IF NOT EXISTS "publicContactEmail" varchar(255),
        ADD COLUMN IF NOT EXISTS "publicContactAddress" varchar(500)
    `);

    await queryRunner.query(`
      ALTER TABLE "public"."blog_pages"
        ADD COLUMN IF NOT EXISTS "showInNavigation" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "navigationOrder" int NOT NULL DEFAULT 0
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."contact_submissions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "submitterName" varchar(200) NOT NULL,
        "submitterEmail" varchar(255) NOT NULL,
        "subject" varchar(200) NOT NULL,
        "message" text NOT NULL,
        "attachmentStoredValue" varchar(500),
        "attachmentFileName" varchar(255),
        "attachmentMimeType" varchar(100),
        "attachmentSizeBytes" int,
        "repliedAt" TIMESTAMPTZ,
        "repliedByUserId" uuid,
        "replyBody" text,
        "replyEmailStatus" varchar(20),
        "replyEmailError" varchar(500),
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_contact_submissions" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_contact_submissions_tenant_created"
        ON "public"."contact_submissions" ("tenantId", "createdAt" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."contact_submissions"`);
    await queryRunner.query(`
      ALTER TABLE "public"."blog_pages"
        DROP COLUMN IF EXISTS "navigationOrder",
        DROP COLUMN IF EXISTS "showInNavigation"
    `);
    await queryRunner.query(`
      ALTER TABLE "public"."tenants"
        DROP COLUMN IF EXISTS "publicContactAddress",
        DROP COLUMN IF EXISTS "publicContactEmail",
        DROP COLUMN IF EXISTS "publicContactPhone"
    `);
  }
}
import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateContactSubmissions1799000000000 implements MigrationInterface {
  name = 'CreateContactSubmissions1799000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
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
  }
}
import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCmsPageImages1798000000001 implements MigrationInterface {
  name = 'AddCmsPageImages1798000000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "public"."pages"
        ADD COLUMN "imageGenerateStatus" varchar(20) NOT NULL DEFAULT 'idle',
        ADD COLUMN "imageGenerateError" varchar(500) NULL,
        ADD COLUMN "imageGeneratedAt" timestamptz NULL,
        ADD COLUMN "imageGenerateJobId" varchar(80) NULL,
        ADD CONSTRAINT "pages_imageGenerateStatus_chk"
          CHECK ("imageGenerateStatus" IN ('idle', 'queued', 'running', 'completed', 'failed'))
    `);
    await queryRunner.query(`
      CREATE TABLE "public"."page_images" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "pageId" uuid NOT NULL,
        "kind" varchar(40) NOT NULL,
        "url" varchar(500) NOT NULL,
        "width" int NULL,
        "height" int NULL,
        "sizeBytes" int NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "page_images_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "page_images_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "public"."pages"("id") ON DELETE CASCADE,
        CONSTRAINT "page_images_pageId_kind_key" UNIQUE ("pageId", "kind")
      )
    `);
    await queryRunner.query(`CREATE INDEX "page_images_pageId_idx" ON "public"."page_images" ("pageId")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."page_images"`);
    await queryRunner.query(`ALTER TABLE "public"."pages" DROP CONSTRAINT IF EXISTS "pages_imageGenerateStatus_chk", DROP COLUMN IF EXISTS "imageGenerateJobId", DROP COLUMN IF EXISTS "imageGeneratedAt", DROP COLUMN IF EXISTS "imageGenerateError", DROP COLUMN IF EXISTS "imageGenerateStatus"`);
  }
}

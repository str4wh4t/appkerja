import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Internal mail (messages) and shared header notifications.
 * Read access follows sender/recipient. Send access follows the active tenant.
 */
export class CreateMessagesAndNotifications1766300000000
  implements MigrationInterface
{
  name = 'CreateMessagesAndNotifications1766300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "public"."message_threads" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "userLowId" uuid NOT NULL,
        "userHighId" uuid NOT NULL,
        "subject" varchar(200) NOT NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "message_threads_tenantId_fkey"
          FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "message_threads_userLowId_fkey"
          FOREIGN KEY ("userLowId") REFERENCES "public"."users"("id") ON DELETE CASCADE,
        CONSTRAINT "message_threads_userHighId_fkey"
          FOREIGN KEY ("userHighId") REFERENCES "public"."users"("id") ON DELETE CASCADE,
        CONSTRAINT "message_threads_pair_chk" CHECK ("userLowId" <> "userHighId")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "message_threads_tenant_pair_idx"
        ON "public"."message_threads" ("tenantId", "userLowId", "userHighId")
    `);
    await queryRunner.query(`
      CREATE INDEX "message_threads_userLowId_idx" ON "public"."message_threads" ("userLowId")
    `);
    await queryRunner.query(`
      CREATE INDEX "message_threads_userHighId_idx" ON "public"."message_threads" ("userHighId")
    `);
    await queryRunner.query(`
      CREATE INDEX "message_threads_updatedAt_idx" ON "public"."message_threads" ("updatedAt")
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."messages" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "threadId" uuid NOT NULL,
        "tenantId" uuid NOT NULL,
        "senderId" uuid NOT NULL,
        "recipientId" uuid NOT NULL,
        "subject" varchar(200) NOT NULL,
        "body" text NOT NULL,
        "status" varchar(20) NOT NULL,
        "readAt" TIMESTAMPTZ,
        "sentAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "messages_threadId_fkey"
          FOREIGN KEY ("threadId") REFERENCES "public"."message_threads"("id") ON DELETE CASCADE,
        CONSTRAINT "messages_tenantId_fkey"
          FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "messages_senderId_fkey"
          FOREIGN KEY ("senderId") REFERENCES "public"."users"("id") ON DELETE CASCADE,
        CONSTRAINT "messages_recipientId_fkey"
          FOREIGN KEY ("recipientId") REFERENCES "public"."users"("id") ON DELETE CASCADE,
        CONSTRAINT "messages_status_chk" CHECK ("status" IN ('draft', 'sent')),
        CONSTRAINT "messages_parties_chk" CHECK ("senderId" <> "recipientId")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "messages_threadId_createdAt_idx"
        ON "public"."messages" ("threadId", "createdAt")
    `);
    await queryRunner.query(`
      CREATE INDEX "messages_sender_status_idx"
        ON "public"."messages" ("senderId", "status")
    `);
    await queryRunner.query(`
      CREATE INDEX "messages_recipient_status_readAt_idx"
        ON "public"."messages" ("recipientId", "status", "readAt")
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."message_attachments" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "messageId" uuid NOT NULL,
        "fileName" varchar(255) NOT NULL,
        "mimeType" varchar(100) NOT NULL,
        "sizeBytes" integer NOT NULL,
        "storageUrl" text NOT NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "message_attachments_messageId_fkey"
          FOREIGN KEY ("messageId") REFERENCES "public"."messages"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "message_attachments_messageId_idx"
        ON "public"."message_attachments" ("messageId")
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."notifications" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "type" varchar(80) NOT NULL,
        "title" varchar(200) NOT NULL,
        "body" text,
        "sourceType" varchar(80) NOT NULL,
        "sourceId" uuid NOT NULL,
        "tenantId" uuid,
        "actionPath" varchar(255),
        "readAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "notifications_userId_fkey"
          FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE,
        CONSTRAINT "notifications_tenantId_fkey"
          FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "notifications_user_unread_created_idx"
        ON "public"."notifications" ("userId", "readAt", "createdAt" DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX "notifications_source_idx"
        ON "public"."notifications" ("sourceType", "sourceId")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."notifications"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."message_attachments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."messages"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."message_threads"`);
  }
}

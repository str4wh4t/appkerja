import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Fresh PostgreSQL schema. All product tables live in `public`.
 * Tenant isolation is `tenantId` + JWT `activeTenantId`.
 * Custom schemas `t_<tenants.code>` are not created here.
 */
export class CreatePublicSchema1765000000000 implements MigrationInterface {
  name = 'CreatePublicSchema1765000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      COMMENT ON SCHEMA "public" IS
      'Shared AppKerja schema. Tenant custom objects use t_<tenants.code> and are created on demand only.'
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."user_statuses" (
        "id" SERIAL PRIMARY KEY,
        "code" varchar(50) NOT NULL UNIQUE,
        "name" varchar(100) NOT NULL,
        "description" text,
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."tenants" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "code" varchar(100) NOT NULL UNIQUE,
        "name" varchar(255) NOT NULL,
        "description" varchar(255),
        "siteName" varchar(120),
        "siteDescription" varchar(500),
        "logoUrl" varchar(2048),
        "faviconRenditions" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "logoHorizontalUrl" varchar(2048),
        "logoHorizontalRenditions" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "siteInstagramHandle" varchar(31),
        "siteXHandle" varchar(16),
        "siteFacebookHandle" varchar(51),
        "siteYouTubeHandle" varchar(31),
        "siteTikTokHandle" varchar(25),
        "publicContactPhone" varchar(50),
        "publicContactEmail" varchar(255),
        "publicContactAddress" varchar(500),
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMPTZ
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."users" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "username" varchar(100) NOT NULL UNIQUE,
        "email" varchar(255) NOT NULL UNIQUE,
        "googleId" varchar(255) UNIQUE,
        "password" varchar(255) NOT NULL,
        "firstName" varchar(255),
        "lastName" varchar(255),
        "phone" varchar(20),
        "avatarUrl" varchar(255),
        "authorProfileUrl" varchar(2048),
        "authorBio" varchar(500),
        "authorInstagramHandle" varchar(31),
        "authorXHandle" varchar(16),
        "authorFacebookHandle" varchar(51),
        "authorYouTubeHandle" varchar(31),
        "authorTikTokHandle" varchar(25),
        "statusId" int NOT NULL REFERENCES "public"."user_statuses"("id"),
        "isEmailVerified" boolean NOT NULL DEFAULT false,
        "activationEmailSentAt" TIMESTAMPTZ,
        "lastLoginAt" TIMESTAMPTZ,
        "completedAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMPTZ
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."roles" (
        "id" SERIAL PRIMARY KEY,
        "code" varchar(50) NOT NULL UNIQUE,
        "name" varchar(100) NOT NULL,
        "description" text,
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."permissions" (
        "id" SERIAL PRIMARY KEY,
        "code" varchar(100) NOT NULL UNIQUE,
        "name" varchar(100) NOT NULL,
        "description" text,
        "resource" varchar(50) NOT NULL,
        "action" varchar(50) NOT NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."user_tenants" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE CASCADE,
        "tenantId" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE ("userId", "tenantId")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."user_roles" (
        "id" SERIAL PRIMARY KEY,
        "userId" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE CASCADE,
        "roleId" int NOT NULL REFERENCES "public"."roles"("id") ON DELETE CASCADE,
        "tenantId" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE ("userId", "roleId", "tenantId")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."role_permissions" (
        "id" SERIAL PRIMARY KEY,
        "roleId" int NOT NULL REFERENCES "public"."roles"("id") ON DELETE CASCADE,
        "permissionId" int NOT NULL REFERENCES "public"."permissions"("id") ON DELETE CASCADE,
        "tenantId" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE ("roleId", "permissionId", "tenantId")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."units" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "parentId" uuid,
        "code" varchar(50) NOT NULL,
        "name" varchar(100) NOT NULL,
        "tenantId" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE RESTRICT,
        "description" text,
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deletedAt" TIMESTAMPTZ,
        UNIQUE ("tenantId", "code")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_units_parentId" ON "public"."units" ("parentId")
    `);
    await queryRunner.query(`
      ALTER TABLE "public"."units"
      ADD CONSTRAINT "FK_units_parentId"
      FOREIGN KEY ("parentId") REFERENCES "public"."units"("id")
      ON DELETE SET NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."user_role_scopes" (
        "id" SERIAL PRIMARY KEY,
        "userRoleId" int NOT NULL REFERENCES "public"."user_roles"("id") ON DELETE CASCADE,
        "scopeType" varchar(50) NOT NULL,
        "scopeId" varchar(100) NOT NULL,
        "tenantId" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE RESTRICT,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE ("userRoleId", "scopeType", "scopeId")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "public"."auth_sessions" (
        "id" uuid PRIMARY KEY,
        "userId" uuid NOT NULL REFERENCES "public"."users"("id") ON DELETE CASCADE,
        "deviceName" varchar(255) NOT NULL,
        "deviceType" varchar(32) NOT NULL,
        "userAgent" varchar(1024),
        "ipAddress" varchar(64),
        "refreshTokenHash" varchar(255),
        "lastSeenAt" TIMESTAMPTZ,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        "revokedAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_auth_sessions_userId" ON "public"."auth_sessions" ("userId")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_auth_sessions_expiresAt" ON "public"."auth_sessions" ("expiresAt")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_auth_sessions_revokedAt" ON "public"."auth_sessions" ("revokedAt")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."auth_sessions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."user_role_scopes"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."units"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."role_permissions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."user_roles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."user_tenants"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."permissions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."roles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."users"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."tenants"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "public"."user_statuses"`);
  }
}

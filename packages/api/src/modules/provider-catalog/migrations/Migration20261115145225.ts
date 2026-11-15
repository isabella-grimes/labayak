import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261115145225 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "provider_document" ("id" text not null, "seller_id" text not null, "service_type_id" text null, "title" text not null, "licence_number" text null, "expires_on" timestamptz null, "file_url" text null, "file_name" text null, "note" text null, "status" text check ("status" in ('submitted', 'accepted', 'rejected')) not null default 'submitted', "admin_note" text null, "reviewed_by" text null, "reviewed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "provider_document_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_provider_document_deleted_at" ON "provider_document" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_provider_document_seller_id" ON "provider_document" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_provider_document_status" ON "provider_document" ("status") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "provider_service_type" add column if not exists "valid_until" timestamptz null, add column if not exists "frozen" boolean not null default false, add column if not exists "frozen_reason" text null;`);

    this.addSql(`alter table if exists "service_listing" add column if not exists "frozen" boolean not null default false, add column if not exists "frozen_reason" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "provider_document" cascade;`);

    this.addSql(`alter table if exists "provider_service_type" drop column if exists "valid_until", drop column if exists "frozen", drop column if exists "frozen_reason";`);

    this.addSql(`alter table if exists "service_listing" drop column if exists "frozen", drop column if exists "frozen_reason";`);
  }

}

import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261113233256 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "service_type" drop constraint if exists "service_type_handle_unique";`);
    this.addSql(`alter table if exists "provider_service_type" drop constraint if exists "provider_service_type_seller_id_service_type_id_unique";`);
    this.addSql(`create table if not exists "provider_service_type" ("id" text not null, "seller_id" text not null, "service_type_id" text not null, "status" text check ("status" in ('requested', 'approved', 'rejected')) not null default 'requested', "admin_note" text null, "reviewed_by" text null, "reviewed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "provider_service_type_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_provider_service_type_deleted_at" ON "provider_service_type" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_provider_service_type_seller_id_service_type_id_unique" ON "provider_service_type" ("seller_id", "service_type_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_provider_service_type_status" ON "provider_service_type" ("status") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "service_listing" ("id" text not null, "service_type_id" text not null, "seller_id" text null, "managed" boolean not null default false, "provider_name" text null, "title" text not null, "title_ar" text null, "description" text null, "description_ar" text null, "details" jsonb null, "fee" numeric null, "currency_code" text not null default 'sar', "pricing_unit" text not null default 'per_person', "status" text check ("status" in ('pending', 'approved', 'rejected')) not null default 'pending', "is_active" boolean not null default true, "admin_note" text null, "reviewed_by" text null, "reviewed_at" timestamptz null, "raw_fee" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "service_listing_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_service_listing_deleted_at" ON "service_listing" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_service_listing_seller_id" ON "service_listing" ("seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_service_listing_service_type_id_status" ON "service_listing" ("service_type_id", "status") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "service_type" ("id" text not null, "handle" text not null, "name" text not null, "name_ar" text null, "description" text null, "description_ar" text null, "icon" text null, "fields" jsonb null, "pricing_units" jsonb null, "is_active" boolean not null default true, "rank" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "service_type_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_service_type_handle_unique" ON "service_type" ("handle") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_service_type_deleted_at" ON "service_type" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "provider_service_type" cascade;`);

    this.addSql(`drop table if exists "service_listing" cascade;`);

    this.addSql(`drop table if exists "service_type" cascade;`);
  }

}

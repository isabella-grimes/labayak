import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261117095517 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "provider_notification" drop constraint if exists "provider_notification_dedupe_key_unique";`);
    this.addSql(`create table if not exists "provider_notification" ("id" text not null, "seller_id" text not null, "kind" text not null, "title" text not null, "title_ar" text null, "body" text null, "body_ar" text null, "link" text null, "dedupe_key" text null, "read_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "provider_notification_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_provider_notification_deleted_at" ON "provider_notification" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_provider_notification_seller_id_read_at" ON "provider_notification" ("seller_id", "read_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_provider_notification_dedupe_key_unique" ON "provider_notification" ("dedupe_key") WHERE dedupe_key IS NOT NULL AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "provider_notification" cascade;`);
  }

}

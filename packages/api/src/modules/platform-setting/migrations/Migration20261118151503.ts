import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261118151503 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "plugin_log" ("id" text not null, "plugin_id" text not null, "event" text not null, "status" text check ("status" in ('ok', 'error', 'skipped')) not null, "ref" text null, "message" text null, "external_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "plugin_log_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_plugin_log_deleted_at" ON "plugin_log" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_plugin_log_plugin_id_created_at" ON "plugin_log" ("plugin_id", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_plugin_log_plugin_id_ref" ON "plugin_log" ("plugin_id", "ref") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "plugin_log" cascade;`);
  }

}

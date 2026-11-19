import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261118190115 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "umrah_package" add column if not exists "trip_type" text check ("trip_type" in ('umrah', 'hajj')) not null default 'umrah', add column if not exists "hajj_year" integer null, add column if not exists "hajj_details" jsonb null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_umrah_package_trip_type" ON "umrah_package" ("trip_type") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_umrah_package_trip_type";`);
    this.addSql(`alter table if exists "umrah_package" drop column if exists "trip_type", drop column if exists "hajj_year", drop column if exists "hajj_details";`);
  }

}

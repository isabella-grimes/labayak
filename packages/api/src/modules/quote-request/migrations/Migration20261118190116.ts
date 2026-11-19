import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261118190116 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "quote_request" add column if not exists "trip_type" text check ("trip_type" in ('umrah', 'hajj')) not null default 'umrah';`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "quote_request" drop column if exists "trip_type";`);
  }

}

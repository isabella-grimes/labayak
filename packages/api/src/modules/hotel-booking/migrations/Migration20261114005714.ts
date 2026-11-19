import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261114005714 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "hotel_booking" add column if not exists "channel" text not null default 'b2b';`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "hotel_booking" drop column if exists "channel";`);
  }

}

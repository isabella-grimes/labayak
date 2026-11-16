import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261116111008 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "service_type" add column if not exists "created_by_seller_id" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "service_type" drop column if exists "created_by_seller_id";`);
  }

}

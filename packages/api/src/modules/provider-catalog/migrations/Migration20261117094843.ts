import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261117094843 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "provider_document" add column if not exists "file_key" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "provider_document" drop column if exists "file_key";`);
  }

}

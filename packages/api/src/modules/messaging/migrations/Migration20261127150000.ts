import { Migration } from "@medusajs/framework/mikro-orm/migrations";

/** Photos and files in chat messages. */
export class Migration20261127150000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "message" add column if not exists "attachments" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "message" drop column if exists "attachments";`);
  }

}

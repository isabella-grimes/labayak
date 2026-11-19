import { Migration } from "@medusajs/framework/mikro-orm/migrations";

/**
 * The provider "Import from Nusuk" feature was removed. Servers that ran its
 * migration keep its extra columns (unused and nullable, so harmless). Any
 * package a provider imported there is taken off the customer site rather
 * than deleted, so nothing is lost. Does nothing where the columns never
 * existed.
 */
export class Migration20261117070000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      do $$
      begin
        if exists (
          select 1 from information_schema.columns
          where table_name = 'umrah_package' and column_name = 'source'
        ) then
          update "umrah_package"
          set "status" = 'unpublished', "featured" = false
          where "source" = 'provider' and "status" = 'published';
        end if;
      end $$;
    `)
  }

  override async down(): Promise<void> {
    // Nothing to undo: packages were only unpublished.
  }
}

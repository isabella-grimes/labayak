import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261116222447 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "package_booking" add column if not exists "travel_date" timestamptz null;`);
    this.addSql(`alter table if exists "package_booking" alter column "agency_customer_id" type text using ("agency_customer_id"::text);`);
    this.addSql(`alter table if exists "package_booking" alter column "agency_customer_id" drop not null;`);

    this.addSql(`alter table if exists "umrah_package" add column if not exists "source" text check ("source" in ('agency', 'provider')) not null default 'agency', add column if not exists "source_url" text null, add column if not exists "package_type" text null, add column if not exists "travel_from" timestamptz null, add column if not exists "travel_until" timestamptz null, add column if not exists "cancellation_policy" text null, add column if not exists "cancellation_policy_ar" text null;`);
    this.addSql(`alter table if exists "umrah_package" alter column "agency_customer_id" type text using ("agency_customer_id"::text);`);
    this.addSql(`alter table if exists "umrah_package" alter column "agency_customer_id" drop not null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "package_booking" drop column if exists "travel_date";`);

    this.addSql(`alter table if exists "package_booking" alter column "agency_customer_id" type text using ("agency_customer_id"::text);`);
    this.addSql(`alter table if exists "package_booking" alter column "agency_customer_id" set not null;`);

    this.addSql(`alter table if exists "umrah_package" drop column if exists "source", drop column if exists "source_url", drop column if exists "package_type", drop column if exists "travel_from", drop column if exists "travel_until", drop column if exists "cancellation_policy", drop column if exists "cancellation_policy_ar";`);

    this.addSql(`alter table if exists "umrah_package" alter column "agency_customer_id" type text using ("agency_customer_id"::text);`);
    this.addSql(`alter table if exists "umrah_package" alter column "agency_customer_id" set not null;`);
  }

}

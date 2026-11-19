import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261116111004 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "package_booking" ("id" text not null, "package_id" text not null, "agency_customer_id" text not null, "lead_seller_id" text null, "customer_id" text not null, "package_title" text null, "travellers" integer not null default 1, "lead_name" text not null, "email" text not null, "phone" text null, "nationality" text null, "notes" text null, "price_per_person" numeric not null, "total" numeric not null, "currency_code" text not null default 'sar', "payment_method" text check ("payment_method" in ('card', 'bank_transfer')) not null, "payment_status" text check ("payment_status" in ('unpaid', 'submitted', 'confirmed', 'rejected')) not null default 'unpaid', "payment_reference" text null, "bank_name" text null, "paid_at" timestamptz null, "status" text check ("status" in ('pending', 'confirmed', 'documents', 'with_provider', 'completed', 'cancelled')) not null default 'pending', "admin_note" text null, "agent_note" text null, "provider_note" text null, "confirmed_by" text null, "confirmed_at" timestamptz null, "raw_price_per_person" jsonb not null, "raw_total" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "package_booking_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_booking_deleted_at" ON "package_booking" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_booking_package_id" ON "package_booking" ("package_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_booking_customer_id" ON "package_booking" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_booking_agency_customer_id" ON "package_booking" ("agency_customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_booking_lead_seller_id" ON "package_booking" ("lead_seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_booking_status" ON "package_booking" ("status") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "umrah_package" ("id" text not null, "agency_customer_id" text not null, "agency_name" text null, "lead_seller_id" text null, "title" text null, "title_ar" text null, "description" text null, "description_ar" text null, "origin_country" text null, "origin_city" text null, "departure_date" timestamptz null, "return_date" timestamptz null, "nights_makkah" integer not null default 0, "nights_madinah" integer not null default 0, "price_per_person" numeric null, "currency_code" text not null default 'sar', "seats_total" integer not null default 0, "seats_sold" integer not null default 0, "items" jsonb not null, "status" text check ("status" in ('draft', 'submitted', 'accepted', 'rejected', 'published', 'unpublished', 'closed')) not null default 'draft', "featured" boolean not null default false, "provider_note" text null, "submitted_at" timestamptz null, "reviewed_at" timestamptz null, "published_at" timestamptz null, "raw_price_per_person" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "umrah_package_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_umrah_package_deleted_at" ON "umrah_package" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_umrah_package_agency_customer_id" ON "umrah_package" ("agency_customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_umrah_package_lead_seller_id" ON "umrah_package" ("lead_seller_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_umrah_package_status" ON "umrah_package" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_umrah_package_origin_country" ON "umrah_package" ("origin_country") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "package_booking" cascade;`);

    this.addSql(`drop table if exists "umrah_package" cascade;`);
  }

}

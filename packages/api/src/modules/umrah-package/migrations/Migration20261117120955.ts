import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261117120955 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "department_order" ("id" text not null, "seller_id" text not null, "source_type" text check ("source_type" in ('purchase', 'booking')) not null, "source_id" text not null, "package_id" text not null, "package_title" text null, "agency_customer_id" text null, "agency_name" text null, "items" jsonb not null, "travellers" integer not null, "departure_date" timestamptz null, "return_date" timestamptz null, "contact" jsonb null, "status" text check ("status" in ('assigned', 'in_progress', 'completed', 'cancelled')) not null default 'assigned', "admin_note" text null, "department_note" text null, "assigned_by" text null, "started_at" timestamptz null, "completed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "department_order_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_department_order_deleted_at" ON "department_order" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_department_order_seller_id_status" ON "department_order" ("seller_id", "status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_department_order_source_type_source_id" ON "department_order" ("source_type", "source_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "package_purchase" ("id" text not null, "package_id" text not null, "agency_customer_id" text not null, "agency_name" text null, "package_title" text null, "items" jsonb not null, "travellers" integer not null, "departure_date" timestamptz null, "return_date" timestamptz null, "group_name" text null, "notes" text null, "cost_total" numeric not null, "currency_code" text not null default 'sar', "payment_method" text check ("payment_method" in ('wallet', 'bank_transfer')) not null, "payment_status" text check ("payment_status" in ('unpaid', 'submitted', 'confirmed', 'rejected')) not null default 'unpaid', "payment_reference" text null, "bank_name" text null, "wallet_transaction_id" text null, "paid_at" timestamptz null, "status" text check ("status" in ('pending', 'paid', 'assigned', 'in_progress', 'completed', 'cancelled')) not null default 'pending', "admin_note" text null, "confirmed_by" text null, "confirmed_at" timestamptz null, "raw_cost_total" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "package_purchase_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_purchase_deleted_at" ON "package_purchase" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_purchase_agency_customer_id" ON "package_purchase" ("agency_customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_purchase_package_id" ON "package_purchase" ("package_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_package_purchase_status" ON "package_purchase" ("status") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "package_booking" drop constraint if exists "package_booking_status_check";`);

    this.addSql(`alter table if exists "package_booking" add column if not exists "cost_total" numeric null, add column if not exists "agency_profit" numeric null, add column if not exists "profit_credited_at" timestamptz null, add column if not exists "profit_transaction_id" text null, add column if not exists "raw_cost_total" jsonb null, add column if not exists "raw_agency_profit" jsonb null;`);
    this.addSql(`alter table if exists "package_booking" add constraint "package_booking_status_check" check("status" in ('pending', 'confirmed', 'assigned', 'in_progress', 'documents', 'with_provider', 'completed', 'cancelled'));`);

    this.addSql(`alter table if exists "umrah_package" add column if not exists "cost_per_seat" numeric null, add column if not exists "raw_cost_per_seat" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "department_order" cascade;`);

    this.addSql(`drop table if exists "package_purchase" cascade;`);

    this.addSql(`alter table if exists "package_booking" drop constraint if exists "package_booking_status_check";`);

    this.addSql(`alter table if exists "package_booking" drop column if exists "cost_total", drop column if exists "agency_profit", drop column if exists "profit_credited_at", drop column if exists "profit_transaction_id", drop column if exists "raw_cost_total", drop column if exists "raw_agency_profit";`);

    this.addSql(`alter table if exists "package_booking" add constraint "package_booking_status_check" check("status" in ('pending', 'confirmed', 'documents', 'with_provider', 'completed', 'cancelled'));`);

    this.addSql(`alter table if exists "umrah_package" drop column if exists "cost_per_seat", drop column if exists "raw_cost_per_seat";`);
  }

}

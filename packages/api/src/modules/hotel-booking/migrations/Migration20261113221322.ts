import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261113221322 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "hotel_booking" ("id" text not null, "customer_id" text not null, "supplier" text not null default 'liteapi', "status" text check ("status" in ('quoted', 'confirmed', 'failed', 'cancelled')) not null default 'quoted', "hotel_id" text not null, "hotel_name" text not null, "city" text null, "hotel_address" text null, "hotel_photo" text null, "checkin" text not null, "checkout" text not null, "rooms" jsonb not null, "guests" jsonb null, "holder" jsonb null, "currency_code" text not null default 'sar', "net_amount" numeric not null, "sell_amount" numeric not null, "markup_percent" integer not null, "refundable" boolean not null default false, "cancellation_policies" jsonb null, "prebook_id" text null, "quote_expires_at" timestamptz null, "supplier_booking_id" text null, "hotel_confirmation_code" text null, "sandbox" boolean not null default true, "wallet_transaction_id" text null, "refund_amount" numeric null, "cancellation_fee" numeric null, "cancelled_at" timestamptz null, "failure_reason" text null, "raw_net_amount" jsonb not null, "raw_sell_amount" jsonb not null, "raw_refund_amount" jsonb null, "raw_cancellation_fee" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "hotel_booking_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_hotel_booking_deleted_at" ON "hotel_booking" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_hotel_booking_customer_id" ON "hotel_booking" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_hotel_booking_status" ON "hotel_booking" ("status") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "hotel_booking" cascade;`);
  }

}

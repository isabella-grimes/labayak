import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261114005718 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "order_transfer" drop constraint if exists "order_transfer_order_group_id_unique";`);
    this.addSql(`create table if not exists "order_transfer" ("id" text not null, "order_group_id" text not null, "cart_id" text null, "customer_id" text null, "amount" numeric not null, "currency_code" text not null default 'sar', "status" text check ("status" in ('awaiting_transfer', 'submitted', 'confirmed', 'rejected', 'cancelled')) not null default 'awaiting_transfer', "bank_name" text null, "transfer_reference" text null, "transfer_date" timestamptz null, "note" text null, "submitted_at" timestamptz null, "admin_note" text null, "reviewed_by" text null, "reviewed_at" timestamptz null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_transfer_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_transfer_deleted_at" ON "order_transfer" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_order_transfer_order_group_id_unique" ON "order_transfer" ("order_group_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_transfer_status" ON "order_transfer" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_order_transfer_customer_id" ON "order_transfer" ("customer_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "order_transfer" cascade;`);
  }

}

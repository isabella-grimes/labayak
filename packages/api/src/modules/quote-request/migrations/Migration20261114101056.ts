import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261114101056 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "quote_request" ("id" text not null, "channel" text not null default 'b2c', "customer_id" text null, "name" text not null, "email" text not null, "phone" text null, "company_name" text null, "services" jsonb not null, "listing_id" text null, "travellers" integer not null default 1, "arrival_date" timestamptz null, "departure_date" timestamptz null, "nationality" text null, "notes" text null, "status" text check ("status" in ('new', 'in_progress', 'quoted', 'closed')) not null default 'new', "quoted_amount" numeric null, "currency_code" text not null default 'sar', "reply" text null, "handled_by" text null, "handled_at" timestamptz null, "raw_quoted_amount" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "quote_request_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_request_deleted_at" ON "quote_request" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_request_status" ON "quote_request" ("status") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_quote_request_customer_id" ON "quote_request" ("customer_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "quote_request" cascade;`);
  }

}

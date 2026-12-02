import { Migration } from "@medusajs/framework/mikro-orm/migrations";

/**
 * Departments become their own records, with teams under them, and each
 * service type belongs to one department. Seeds the eight departments teams
 * already use and places the existing service types in them.
 */
export class Migration20261127180000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "department" ("id" text not null, "handle" text not null, "name" text not null, "name_ar" text null, "is_active" boolean not null default true, "rank" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "department_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_department_handle_unique" ON "department" ("handle") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_department_deleted_at" ON "department" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`insert into "department" ("id", "handle", "name", "name_ar", "rank") values
      ('dept_hotel', 'hotel', 'Hotels', 'الفنادق', 10),
      ('dept_flight', 'flight', 'Flight ticketing', 'تذاكر الطيران', 20),
      ('dept_visa', 'visa', 'Visa', 'التأشيرات', 30),
      ('dept_transport', 'transport', 'Transportation', 'النقل', 40),
      ('dept_catering', 'catering', 'Catering', 'الإعاشة', 50),
      ('dept_ziyarat', 'ziyarat', 'Ziyarat and guides', 'الزيارات والمرشدون', 60),
      ('dept_hajj', 'hajj', 'Hajj and Mashair (Mina, Arafat, Muzdalifah)', 'الحج والمشاعر (منى وعرفات ومزدلفة)', 70),
      ('dept_other', 'other', 'Other services', 'خدمات أخرى', 80)
      on conflict do nothing;`);

    this.addSql(`alter table if exists "service_type" add column if not exists "department" text null;`);
    this.addSql(`update "service_type" set "department" = case "handle"
      when 'visa' then 'visa' when 'hotel' then 'hotel' when 'transport' then 'transport'
      when 'catering' then 'catering' when 'ziyarah' then 'ziyarat' when 'mutawwif' then 'ziyarat'
      else null end where "department" is null;`);
    // Types a team created belong to that team's department.
    this.addSql(`update "service_type" st set "department" = s.metadata->>'department_type' from "seller" s
      where st."department" is null and st.created_by_seller_id = s.id and s.metadata->>'department_type' is not null;`);
    this.addSql(`update "service_type" set "department" = 'other' where "department" is null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "service_type" drop column if exists "department";`);
    this.addSql(`drop table if exists "department" cascade;`);
  }

}

import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261117120959 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "wallet_transaction" drop constraint if exists "wallet_transaction_reason_check";`);

    this.addSql(`alter table if exists "wallet_transaction" add constraint "wallet_transaction_reason_check" check("reason" in ('topup', 'order_payment', 'hotel_booking', 'refund', 'adjustment', 'reversal', 'package_purchase', 'sales_profit'));`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "wallet_transaction" drop constraint if exists "wallet_transaction_reason_check";`);

    this.addSql(`alter table if exists "wallet_transaction" add constraint "wallet_transaction_reason_check" check("reason" in ('topup', 'order_payment', 'hotel_booking', 'refund', 'adjustment', 'reversal'));`);
  }

}

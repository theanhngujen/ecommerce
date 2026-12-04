# Payment through ZaloPay, replacing PayOS

**Superseded by ADR 0010 (VNPAY), 2026-11-11.**

The business owner switched the payment gateway from PayOS to ZaloPay (replacing ADR 0008), because PayOS could not link a receiving account at the bank the business uses. The PayOS code never ran for real, so it is dropped entirely with no data to migrate. ZaloPay still sits behind the payment gateway interface (`api/src/payments/gateway.ts`): tests use an in-memory gateway and self-signed callbacks, local runs use the payment simulator, and payments are still recorded through one idempotent function.

## Considered Options

- Keep PayOS and open another receiving account at a bank PayOS supports: the business owner declined.
- SePay receiving directly into the bank account: it only reports balance changes, so we would have to build the payment page, expiry and cancellation ourselves.

## Consequences

- ZaloPay's transaction code (`app_trans_id`) must start with the date `yymmdd` in GMT+7, so the order code cannot be used as is. The gateway returns this code when creating the link, and the order stores it (`order.gateway_reference`) for later queries. The code has the form `yymmdd_<order code>_<8 random hex>` (added 2026-11-10): order codes are unique only within one DB and restart when the DB is reset, while the public sandbox merchant is shared by everyone, and ZaloPay rejects a duplicate `app_trans_id` (-68).
- ZaloPay has no API to cancel an unpaid order: cancelling the order in our system does not cancel the ZaloPay payment page. Money arriving for a cancelled order goes to the Needs reconciliation list as before.
- The callback always returns HTTP 200, with the result in `return_code`. A wrong MAC returns `-1` and records nothing; a system error returns `0` so ZaloPay retries.
- ZaloPay requires merchants to query when no callback arrives, so before cancelling an overdue order the expiry job asks the gateway once: if paid, record the payment and do not cancel.
- ZaloPay has a sandbox: try in the sandbox first, then with real money. Production refuses to start with sandbox keys, as it does with missing keys.
- Customers can pay by wallet, card or bank account, depending on the merchant configuration. Amounts not matching the order total are rarer than with bank transfers, but still go to the Needs reconciliation list.
- ZaloPay has a refund API (`/v2/refund`); M6 will decide whether to use it.

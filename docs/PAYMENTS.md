# Paid plans (design only)

Nothing here is built or switched on. Points in the game can never be bought with money, and children never see a price or a payment screen.

## Plans
| Plan | Who pays | What they get | Suggested price |
|---|---|---|---|
| Free | — | Full school day, guest play, one child, rooms with invited friends | free |
| Family | A parent | Up to 4 children, all seasons and worlds, Build Mode sharing, monthly progress email | small monthly or yearly fee |
| School | A school | Unlimited classes and teachers, class reports, priority support, a signed data agreement | per class per year |

Prices should be tested with real parents and schools during the beta.

## How it would work
- **Web:** Stripe Checkout, opened only from the grown-ups' dashboard. A Stripe webhook (a Supabase Edge Function) records the plan on the adult's row; the game reads it through a new `my_plan()` function. No card details ever touch our servers.
- **App stores:** Apple and Google require their own in-app purchase for digital content, so the store versions would use StoreKit and Google Play Billing (or RevenueCat to handle both), again only inside the grown-ups' area behind a parental gate.
- **Schools:** invoices, not card payments. An admin marks a school's plan on the admin page.

## What you need to decide
- Which features are paid, and the prices.
- A Stripe account (and Apple/Google accounts for the stores).
- Tax and refund rules for your country; a lawyer should check the terms for families and schools.

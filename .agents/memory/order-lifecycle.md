---
name: Store order lifecycle
description: Order acceptance, courier returns, terminal delivery states, and the external database transition required for restocking.
---

The intended order flow is pending → approved → shipped → completed if received. A pending order can be rejected, which cancels it and restores stock. A shipped order with a recorded `not_received` outcome stays with the courier until an authenticated, separate physical-return action confirms the parcel is back at the store; generic status updates must not close it. Only then is it marked returned and restocked. Received orders become completed and terminal. Restocking is idempotent.

The connected external database also needs the additive `shipped → refunded` row in `public.order_status_transitions`, recorded in `supabase/03-order-return-transition.sql`. It was added to the current database after the user approved it.

**Why:** The existing database allowed `shipped → delivered` and `delivered → refunded`, but not a courier return after failed delivery. The user requested a separate failed-delivery return path and authorized adding this transition without changing existing orders.

**How to apply:** Preserve the external database and its order history. Apply the idempotent SQL transition before enabling courier-return actions on any separate database. Do not restock or allow a generic status update merely for a `not_received` outcome; wait until the authenticated physical-return action confirms the package is back at the store.

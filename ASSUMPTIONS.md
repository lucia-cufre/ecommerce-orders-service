# Assumptions

Business rules that weren't fully defined in the requirements, and the decisions I made.

## Scope

- "Order management" is interpreted as the customer's view of their own orders
  ("My orders"), since payments and refunds are customer actions. There is no admin panel.
- Customers are identified only by email. Authentication is out of scope
  (see Known limitations in the README).

## Orders

- The cart lives only in the frontend. The order is created when the customer goes to
  pay, so the 10-minute payment window starts at order creation, not while browsing.
- Orders are immutable once created. To change products or quantities, the customer
  creates a new order.
- Orders are never deleted, because they are financial records. If cleanup is needed,
  unpaid orders could be archived (soft delete) instead.
- Product prices are copied into each order line when the order is created, so later
  price changes don't affect existing orders.

## Currency and prices

- The order currency is the customer's `orderCurrency`.
- A product without a price in that currency can't be added to the order.
- All amounts are stored as integers in minor units (pence / cents).
- Amounts are rounded per line, to the nearest minor unit.

## VAT

- The VAT rate depends on the customer's `deliveryCountry`: 20% for GB and 23% for IE
  (standard rates).
- VAT is calculated on the discounted amount (subtotal − discount), following UK (HMRC)
  and EU rules for simple percentage discounts.

## Discount coupons

- One coupon per order.
- The coupon must belong to the customer and must not be expired.
- A coupon with a category only applies to products in that category. A coupon with
  `category: null` applies to all products.
- Coupons are not marked as used after an order, because the data model has no field
  for it. This is a known limitation.
- The coupon code is copied into the order (no foreign key), so the order keeps it even
  if the coupon changes later.

## Stock

- Stock is reserved (decremented) when the order is created.
- Stock is returned when an order expires, is cancelled or is refunded.
- If there isn't enough stock and `allowSellingWhenOutOfStock` is false, the order is
  rejected.

## Payments

- A failed payment attempt doesn't close the order. The customer can retry until the
  order expires.
- Payment is rejected if the order is already paid, expired, cancelled or refunded.
- The 10-minute rule is checked when paying (`expiresAt`), so it holds even if the
  expiration job hasn't run yet.

## Customer counters

- `completedOrdersCount` is incremented when an order is paid.
- `abandonedOrdersCount` is incremented when an order expires.

## Refunds

- Only full refunds of paid orders, so there is at most one refund per order.
- The refund amount is always the order total.

## Confirmation emails

- Emails are sent at least once: in rare cases (a worker crash right after sending),
  a customer could receive a duplicate confirmation.
- After N failed attempts, the email is marked as failed and stays in the outbox for
  investigation. The order stays paid.

## IDs

- Customers, products and coupons keep the string IDs from the provided data.
- New records (orders, items, payments, refunds, outbox events) use UUIDs, which can't
  be guessed. This matters because there is no authentication.


  When allowSellingWhenOutOfStock is true, stock is still decremented and can go below zero; a negative value represents units on backorder.
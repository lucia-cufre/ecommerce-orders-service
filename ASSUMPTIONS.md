# Assumptions

Business rules that weren't fully defined in the requirements, and the decisions I made.

## Scope

- "Order management" covers both sides: customers see and act on their own orders
  ("My orders": pay, request a refund), and management sees all orders and approves,
  rejects or retries refunds. Both live in the same app for this assessment.
- Customers are identified only by email. Authentication is out of scope.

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

## Payments

- A failed payment attempt doesn't close the order. The customer can retry until the
  order expires.
- Payment is rejected if the order is already paid, expired or refunded.

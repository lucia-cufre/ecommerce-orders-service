import { formatMoney, type OrderDetails } from "../api";

// Items, discount, VAT and total of an order
export default function OrderBreakdown({ order }: { order: OrderDetails }) {
  const { currency } = order.pricing;
  const money = (minor: number) => formatMoney(minor, currency);

  return (
    <div className="overflow-auto">
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th>Quantity</th>
            <th className="amount">Unit price</th>
            <th className="amount">Total</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.productId}>
              <td>{item.name}</td>
              <td>{item.quantity}</td>
              <td className="amount">{money(item.unitPriceMinor)}</td>
              <td className="amount">{money(item.lineTotalMinor)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3}>Subtotal</td>
            <td className="amount">{money(order.pricing.subtotalMinor)}</td>
          </tr>
          {order.pricing.discountMinor > 0 && (
            <tr>
              <td colSpan={3}>Discount ({order.pricing.couponCode})</td>
              <td className="amount">-{money(order.pricing.discountMinor)}</td>
            </tr>
          )}
          <tr>
            <td colSpan={3}>VAT ({order.pricing.vatRate}%)</td>
            <td className="amount">{money(order.pricing.vatMinor)}</td>
          </tr>
          <tr>
            <td colSpan={3}>
              <strong>Total</strong>
            </td>
            <td className="amount">
              <strong>{money(order.pricing.totalMinor)}</strong>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

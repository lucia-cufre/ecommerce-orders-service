import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ApiError,
  formatMoney,
  formatStatus,
  getAllOrders,
  type OrderSummary,
} from "../api";

const PAYMENT_STATUSES = [
  "pending",
  "paid",
  "expired",
  "refund_pending",
  "refunded",
];

const formatDate = (date: string) =>
  new Date(date).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });

// Management: every order, with a filter by payment status.
// No authentication in this assessment; in production this page would require an admin login.
export default function ManagementOrdersPage() {
  const [paymentStatus, setPaymentStatus] = useState("");
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Changing this number reloads the list (Refresh button)
  const [reloadKey, setReloadKey] = useState(0);

  // Load the orders whenever the filter changes or a reload is requested
  useEffect(() => {
    let cancelled = false; // ignore the answer if the filter changed meanwhile
    getAllOrders(paymentStatus || undefined)
      .then((list) => {
        if (cancelled) return;
        setOrders(list.data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError ? err.message : "Couldn't load the orders.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [paymentStatus, reloadKey]);

  return (
    <>
      <h1>Management</h1>

      <fieldset role="group">
        <select
          value={paymentStatus}
          onChange={(e) => {
            setOrders(null);
            setPaymentStatus(e.target.value);
          }}
          aria-label="Payment status"
        >
          <option value="">All payment statuses</option>
          {PAYMENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {formatStatus(status)}
            </option>
          ))}
        </select>
        <button
          className="secondary outline"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          Refresh
        </button>
      </fieldset>

      {error && (
        <article role="alert">
          <strong>Error:</strong> {error}
        </article>
      )}

      {!orders && !error && <p aria-busy="true">Loading orders...</p>}

      {orders && orders.length === 0 && <p>No orders found.</p>}

      {orders && orders.length > 0 && (
        <div className="overflow-auto">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Customer</th>
                <th>Products</th>
                <th>Total</th>
                <th>Order</th>
                <th>Payment</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{formatDate(order.createdAt)}</td>
                  <td>{order.customerEmail}</td>
                  <td>{order.productsCount}</td>
                  <td>{formatMoney(order.totalMinor, order.currency)}</td>
                  <td>{formatStatus(order.orderStatus)}</td>
                  <td>{formatStatus(order.paymentStatus)}</td>
                  <td>
                    <Link to={`/management/orders/${order.id}`}>View</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

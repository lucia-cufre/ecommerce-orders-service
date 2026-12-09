import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ApiError,
  formatMoney,
  formatStatus,
  getAllOrders,
  type OrderList,
} from "../api";
import Pagination from "../components/Pagination";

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

// Management: every order, with filters by payment status and customer email.
// No authentication in this assessment; in production this page would require an admin login.
export default function ManagementOrdersPage() {
  const [paymentStatus, setPaymentStatus] = useState("");
  // The input changes on every key; the filter only when the form is submitted
  const [emailInput, setEmailInput] = useState("");
  const [email, setEmail] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<OrderList | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Changing this number reloads the list (Refresh button)
  const [reloadKey, setReloadKey] = useState(0);
  // True while a Refresh is running, to show the spinner on the button
  const [refreshing, setRefreshing] = useState(false);

  // Load the orders whenever a filter or the page changes, or a reload is requested
  useEffect(() => {
    let cancelled = false; // ignore the answer if the filter changed meanwhile
    getAllOrders({ paymentStatus, email, page })
      .then((loaded) => {
        if (cancelled) return;
        setList(loaded);
        setError(null);
        setRefreshing(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError ? err.message : "Couldn't load the orders.",
        );
        setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [paymentStatus, email, page, reloadKey]);

  // Any filter change goes back to the first page
  function changeStatus(status: string) {
    setList(null);
    setPage(1);
    setPaymentStatus(status);
  }

  function searchEmail(event: FormEvent) {
    event.preventDefault();
    setList(null);
    setPage(1);
    setEmail(emailInput.trim().toLowerCase());
  }

  function clearEmail() {
    setEmailInput("");
    if (!email) return;
    setList(null);
    setPage(1);
    setEmail("");
  }

  function refresh() {
    setRefreshing(true);
    setReloadKey((key) => key + 1);
  }

  function changePage(newPage: number) {
    setList(null);
    setPage(newPage);
  }

  const orders = list?.data;

  return (
    <>
      <h1>Management</h1>

      <fieldset role="group">
        <select
          value={paymentStatus}
          onChange={(e) => changeStatus(e.target.value)}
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
          onClick={refresh}
          aria-busy={refreshing}
          disabled={refreshing}
        >
          Refresh
        </button>
      </fieldset>

      <form onSubmit={searchEmail}>
        <fieldset role="group">
          <input
            type="email"
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="Customer email"
            aria-label="Customer email"
          />
          <button type="submit">Search</button>
          {email && (
            <button type="button" className="secondary" onClick={clearEmail}>
              Clear
            </button>
          )}
        </fieldset>
      </form>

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

      {list && (
        <Pagination
          page={list.pagination.page}
          pageSize={list.pagination.pageSize}
          total={list.pagination.total}
          onPageChange={changePage}
        />
      )}
    </>
  );
}

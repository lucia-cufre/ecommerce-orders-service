import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ApiError,
  formatMoney,
  formatStatus,
  getMyOrders,
  type OrderList,
} from "../api";
import Pagination from "../components/Pagination";

type Props = {
  email: string;
  setEmail: (email: string) => void;
};

const formatDate = (date: string) =>
  new Date(date).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export default function MyOrdersPage({ email, setEmail }: Props) {
  const [emailInput, setEmailInput] = useState(email);
  const [list, setList] = useState<OrderList | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  // Changing this number reloads the list, even if the email didn't change
  const [reloadKey, setReloadKey] = useState(0);

  // Load the customer's orders whenever the email changes or a reload is requested
  useEffect(() => {
    if (!email) return;
    let cancelled = false; // ignore the answer if the email changed meanwhile
    getMyOrders(email, page)
      .then((loaded) => {
        if (cancelled) return;
        setList(loaded);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError ? err.message : "Couldn't load your orders.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [email, page, reloadKey]);

  function showOrders(event: FormEvent) {
    event.preventDefault();
    setList(null);
    setPage(1);
    setEmail(emailInput.trim().toLowerCase());
    setReloadKey((key) => key + 1);
  }

  const orders = list?.data;

  function changePage(newPage: number) {
    setList(null);
    setPage(newPage);
  }

  return (
    <>
      <h1>My orders</h1>

      <form onSubmit={showOrders}>
        <fieldset role="group">
          <input
            type="email"
            required
            value={emailInput}
            onChange={(e) => setEmailInput(e.target.value)}
            placeholder="alice@example.com"
            aria-label="Email"
          />
          <button type="submit">Show my orders</button>
        </fieldset>
      </form>

      {error && (
        <article role="alert">
          <strong>Error:</strong> {error}
        </article>
      )}

      {email && !orders && !error && <p aria-busy="true">Loading orders...</p>}

      {orders && orders.length === 0 && (
        <p>
          You don't have any orders yet. <Link to="/">Browse products</Link>
        </p>
      )}

      {orders && orders.length > 0 && (
        <div className="overflow-auto">
          <table>
            <thead>
              <tr>
                <th>Date</th>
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
                  <td>{order.productsCount}</td>
                  <td>{formatMoney(order.totalMinor, order.currency)}</td>
                  <td>{formatStatus(order.orderStatus)}</td>
                  <td>{formatStatus(order.paymentStatus)}</td>
                  <td>
                    <Link to={`/orders/${order.id}`}>View</Link>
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

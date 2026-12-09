import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ApiError,
  formatStatus,
  getOrderForManagement,
  refundAction,
  type OrderDetails,
} from "../api";
import OrderBreakdown from "../components/OrderBreakdown";

type RefundAction = "approve" | "reject" | "retry";

// Each action the backend can offer, with its button label and the message shown after it
const REFUND_ACTIONS: Record<
  string,
  { action: RefundAction; label: string; done: string }
> = {
  approve_refund: {
    action: "approve",
    label: "Approve refund",
    done: "Refund approved. It will be processed in the background in a few seconds.",
  },
  reject_refund: {
    action: "reject",
    label: "Reject refund",
    done: "Refund rejected. The order stays paid.",
  },
  retry_refund: {
    action: "retry",
    label: "Retry refund",
    done: "Refund sent for processing again.",
  },
};

const formatDate = (date: string | null) =>
  date
    ? new Date(date).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "-";

// Management: any order, with internal details and the refund actions
export default function ManagementOrderPage() {
  const { id = "" } = useParams();
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Changing this number reloads the order (Refresh button)
  const [reloadKey, setReloadKey] = useState(0);

  // Load the order
  useEffect(() => {
    let cancelled = false; // ignore the answer if the page changed meanwhile
    getOrderForManagement(id)
      .then((loaded) => {
        if (cancelled) return;
        setOrder(loaded);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError ? err.message : "Couldn't load the order.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  async function runRefundAction(key: string) {
    const { action, done } = REFUND_ACTIONS[key];
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      setOrder(await refundAction(id, action));
      setMessage(done);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (error && !order) return <article role="alert">{error}</article>;
  if (!order) return <p aria-busy="true">Loading order...</p>;

  const refundActions = order.availableActions.filter(
    (action) => action in REFUND_ACTIONS,
  );

  return (
    <>
      <p>
        <Link to="/management">Back to all orders</Link>
      </p>

      <hgroup>
        <h1>Order</h1>
        <p>
          <small>{order.id}</small>
        </p>
      </hgroup>

      {message && <article>{message}</article>}
      {error && (
        <article role="alert">
          <strong>Error:</strong> {error}
        </article>
      )}

      <div className="grid">
        <article>
          <header>
            <strong>Customer</strong>
          </header>
          <p>
            {order.customer?.name}
            <br />
            {order.customer?.email}
            <br />
            Delivery country: {order.deliveryCountry}
          </p>
        </article>

        <article>
          <header>
            <strong>Status</strong>
          </header>
          <p>
            Order: <strong>{formatStatus(order.orderStatus)}</strong>
            <br />
            Payment: <strong>{formatStatus(order.paymentStatus)}</strong>
            <br />
            Refund:{" "}
            <strong>
              {order.refund ? formatStatus(order.refund.status) : "none"}
            </strong>
          </p>
        </article>
      </div>

      {refundActions.length > 0 && (
        <div role="group">
          {refundActions.map((key) => (
            <button
              key={key}
              className={key === "reject_refund" ? "secondary" : undefined}
              onClick={() => runRefundAction(key)}
              disabled={busy}
            >
              {REFUND_ACTIONS[key].label}
            </button>
          ))}
        </div>
      )}

      <h2>Items</h2>
      <OrderBreakdown order={order} />

      <h2>Dates</h2>
      <p>
        Created: {formatDate(order.dates.createdAt)}
        <br />
        Payment deadline: {formatDate(order.dates.expiresAt)}
        <br />
        Paid: {formatDate(order.dates.paidAt)}
        <br />
        Refunded: {formatDate(order.dates.refundedAt)}
      </p>

      <h2>Payment attempts</h2>
      {order.paymentAttempts && order.paymentAttempts.length > 0 ? (
        <ul>
          {order.paymentAttempts.map((attempt, index) => (
            <li key={index}>
              {formatDate(attempt.createdAt)}: {attempt.status}
            </li>
          ))}
        </ul>
      ) : (
        <p>No payment attempts.</p>
      )}

      <h2>Confirmation email</h2>
      {order.confirmationEmail ? (
        <p>
          Status: <strong>{order.confirmationEmail.status}</strong> · Attempts:{" "}
          {order.confirmationEmail.attempts}
          {order.confirmationEmail.lastError && (
            <> · Last error: {order.confirmationEmail.lastError}</>
          )}
        </p>
      ) : (
        <p>Not sent: the order hasn't been paid.</p>
      )}

      <p>
        <button
          className="secondary outline"
          onClick={() => setReloadKey((key) => key + 1)}
          disabled={busy}
        >
          Refresh
        </button>
      </p>
    </>
  );
}

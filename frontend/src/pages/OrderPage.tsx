import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ApiError,
  formatStatus,
  getMyOrder,
  payOrder,
  requestRefund,
  type OrderDetails,
} from "../api";
import OrderBreakdown from "../components/OrderBreakdown";

// Seconds left until a date, updated every second
function useSecondsLeft(until: string | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!until) return 0;
  return Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000));
}

export default function OrderPage({ email }: { email: string }) {
  const { id = "" } = useParams();
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Changing this number reloads the order (Refresh button, end of the countdown)
  const [reloadKey, setReloadKey] = useState(0);

  // Load the order
  useEffect(() => {
    if (!email) return;
    let cancelled = false; // ignore the answer if the page changed meanwhile
    getMyOrder(id, email)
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
  }, [id, email, reloadKey]);

  const secondsLeft = useSecondsLeft(order?.dates.expiresAt);
  const isPending = order?.paymentStatus === "pending";
  const expiresAt = order?.dates.expiresAt;

  // When the 10 minutes are over, reload: the backend stops offering "pay"
  useEffect(() => {
    if (!isPending || !expiresAt) return;
    const msLeft = new Date(expiresAt).getTime() - Date.now();
    const timer = setTimeout(
      () => setReloadKey((key) => key + 1),
      Math.max(0, msLeft) + 1000,
    );
    return () => clearTimeout(timer);
  }, [isPending, expiresAt]);

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await action();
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

  const pay = (success: boolean) =>
    runAction(async () => {
      const result = await payOrder(id, email, success);
      setOrder(result.order);
      setMessage(
        result.result === "success"
          ? "Payment successful. A confirmation email is on its way."
          : "The payment failed. You can try again before the time runs out.",
      );
    });

  const refund = () =>
    runAction(async () => {
      setOrder(await requestRefund(id, email));
      setMessage("Refund requested. We'll review it shortly.");
    });

  if (!email) {
    return (
      <p>
        Enter your email on the <Link to="/orders">My orders</Link> page to see
        this order.
      </p>
    );
  }
  if (error && !order) return <article role="alert">{error}</article>;
  if (!order) return <p aria-busy="true">Loading order...</p>;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  const actions = order.availableActions;

  return (
    <>
      <hgroup>
        <h1>Order</h1>
        <p>
          <small>{order.id}</small>
        </p>
      </hgroup>

      <p>
        Order status: <strong>{formatStatus(order.orderStatus)}</strong> ·
        Payment status: <strong>{formatStatus(order.paymentStatus)}</strong>
        {order.refund && (
          <>
            {" "}
            · Refund: <strong>{formatStatus(order.refund.status)}</strong>
          </>
        )}
      </p>

      {message && <article>{message}</article>}
      {error && (
        <article role="alert">
          <strong>Error:</strong> {error}
        </article>
      )}

      <OrderBreakdown order={order} />

      {actions.includes("pay") && (
        <article>
          <p>
            Time left to pay:{" "}
            <strong>
              {minutes}:{seconds}
            </strong>
          </p>
          <p>
            <small>
              Payments are simulated: choose the result of the attempt.
            </small>
          </p>
          <div role="group">
            <button onClick={() => pay(true)} disabled={busy}>
              Pay (success)
            </button>
            <button
              className="secondary"
              onClick={() => pay(false)}
              disabled={busy}
            >
              Pay (failure)
            </button>
          </div>
        </article>
      )}

      <div className="actions">
        {actions.includes("request_refund") && (
          <button className="outline" onClick={refund} disabled={busy}>
            Request a full refund
          </button>
        )}
        <button
          className="secondary outline"
          onClick={() => setReloadKey((key) => key + 1)}
          disabled={busy}
        >
          Refresh
        </button>
      </div>
    </>
  );
}

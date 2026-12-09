import {
  useEffect,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ApiError,
  createOrder,
  formatPrices,
  getProducts,
  type CartItem,
  type Product,
} from "../api";

type Props = {
  cart: CartItem[];
  setCart: Dispatch<SetStateAction<CartItem[]>>;
  email: string;
  setEmail: (email: string) => void;
};

export default function CartPage({ cart, setCart, email, setEmail }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  // Needed to show names and prices: the cart only keeps ids and quantities
  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch((err: Error) => setError(err.message));
  }, []);

  function changeQuantity(productId: string, quantity: number) {
    setCart((current) =>
      quantity <= 0
        ? current.filter((item) => item.productId !== productId)
        : current.map((item) =>
            item.productId === productId ? { ...item, quantity } : item,
          ),
    );
  }

  // Creating the order starts its 10-minute payment window
  async function checkout(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const order = await createOrder(email, cart, couponCode.trim());
      setCart([]);
      setCouponCode("");
      navigate(`/orders/${order.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (cart.length === 0) {
    return (
      <>
        <h1>Cart</h1>
        <p>
          Your cart is empty. <Link to="/">Browse products</Link>
        </p>
      </>
    );
  }

  const productById = new Map(products.map((product) => [product.id, product]));

  return (
    <>
      <hgroup>
        <h1>Cart</h1>
        <p>
          The currency and VAT depend on your delivery country, and are shown on
          the next step.
        </p>
      </hgroup>

      {error && (
        <article role="alert">
          <strong>Error:</strong> {error}
        </article>
      )}

      <div className="overflow-auto">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Unit price (excl. VAT)</th>
              <th>Quantity</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {cart.map((item) => {
              const product = productById.get(item.productId);
              return (
                <tr key={item.productId}>
                  <td>{product?.name ?? "..."}</td>
                  <td>{product ? formatPrices(product) : ""}</td>
                  <td>
                    <input
                      className="quantity-input"
                      type="number"
                      min={1}
                      max={100}
                      value={item.quantity}
                      onChange={(e) =>
                        changeQuantity(item.productId, Number(e.target.value))
                      }
                      aria-label="Quantity"
                    />
                  </td>
                  <td className="amount">
                    <button
                      className="secondary outline"
                      onClick={() => changeQuantity(item.productId, 0)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <article>
        <form onSubmit={checkout}>
          <div className="grid">
            <label>
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alice@example.com"
              />
            </label>
            <label>
              Discount coupon (optional)
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
              />
            </label>
          </div>
          <div className="actions">
            <button type="submit" aria-busy={submitting} disabled={submitting}>
              Proceed to payment
            </button>
            <Link to="/">Continue shopping</Link>
          </div>
        </form>
      </article>
    </>
  );
}

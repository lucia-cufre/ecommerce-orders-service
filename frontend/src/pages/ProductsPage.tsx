import {
  useEffect,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  ApiError,
  createOrder,
  formatMoney,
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

export default function ProductsPage({
  cart,
  setCart,
  email,
  setEmail,
}: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function addToCart(productId: string) {
    setCart((current) => {
      const existing = current.find((item) => item.productId === productId);
      if (existing) {
        return current.map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [...current, { productId, quantity: 1 }];
    });
  }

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

  if (loading) return <p aria-busy="true">Loading products...</p>;

  const productById = new Map(products.map((product) => [product.id, product]));

  return (
    <>
      <h1>Products</h1>
      <p>
        Prices exclude VAT. VAT and discounts are calculated when you proceed to
        payment.
      </p>

      {error && (
        <article role="alert">
          <strong>Error:</strong> {error}
        </article>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          gap: "1rem",
        }}
      >
        {products.map((product) => (
          <article key={product.id} style={{ margin: 0 }}>
            <header>
              <strong>{product.name}</strong>
              {product.category && <small> · {product.category}</small>}
            </header>
            <p>{product.shortDescription}</p>
            <p>
              {product.priceGbpMinor !== null &&
                formatMoney(product.priceGbpMinor, "GBP")}
              {product.priceGbpMinor !== null &&
                product.priceEurMinor !== null &&
                " · "}
              {product.priceEurMinor !== null &&
                formatMoney(product.priceEurMinor, "EUR")}
            </p>
            <button
              onClick={() => addToCart(product.id)}
              disabled={!product.available}
            >
              {product.available ? "Add to cart" : "Out of stock"}
            </button>
          </article>
        ))}
      </div>

      <h2>Cart</h2>
      {cart.length === 0 ? (
        <p>Your cart is empty.</p>
      ) : (
        <article>
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Quantity</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cart.map((item) => (
                <tr key={item.productId}>
                  <td>
                    {productById.get(item.productId)?.name ?? item.productId}
                  </td>
                  <td>
                    <input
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
                  <td>
                    <button
                      className="secondary outline"
                      onClick={() => changeQuantity(item.productId, 0)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <form onSubmit={checkout}>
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
            <button type="submit" aria-busy={submitting} disabled={submitting}>
              Proceed to payment
            </button>
          </form>
        </article>
      )}
    </>
  );
}

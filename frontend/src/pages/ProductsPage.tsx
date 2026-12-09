import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { Link } from "react-router-dom";
import { formatPrices, getProducts, type CartItem, type Product } from "../api";

type Props = {
  cart: CartItem[];
  setCart: Dispatch<SetStateAction<CartItem[]>>;
};

export default function ProductsPage({ cart, setCart }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  if (loading) return <p aria-busy="true">Loading products...</p>;

  const quantityInCart = (productId: string) =>
    cart.find((item) => item.productId === productId)?.quantity ?? 0;
  const cartSize = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      <hgroup>
        <h1>Products</h1>
        <p>Prices exclude VAT. VAT and discounts are calculated at checkout.</p>
      </hgroup>

      {error && (
        <article role="alert">
          <strong>Error:</strong> {error}
        </article>
      )}

      {cartSize > 0 && (
        <article className="actions">
          <span>
            {cartSize} {cartSize === 1 ? "item" : "items"} in your cart
          </span>
          <Link to="/cart" role="button">
            Go to cart
          </Link>
        </article>
      )}

      <div className="product-grid">
        {products.map((product) => {
          const inCart = quantityInCart(product.id);
          return (
            <article key={product.id} className="product-card">
              {product.category && (
                <span className="category">{product.category}</span>
              )}
              <h3>{product.name}</h3>
              <p className="description">{product.shortDescription}</p>
              <p className="price">{formatPrices(product)}</p>
              <button
                onClick={() => addToCart(product.id)}
                disabled={!product.available}
                className={inCart > 0 ? "secondary" : undefined}
              >
                {!product.available
                  ? "Out of stock"
                  : inCart > 0
                    ? `Add another (${inCart} in cart)`
                    : "Add to cart"}
              </button>
            </article>
          );
        })}
      </div>
    </>
  );
}

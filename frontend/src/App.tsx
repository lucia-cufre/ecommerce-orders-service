import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { useEffect, useState } from "react";
import type { CartItem } from "./api";
import ProductsPage from "./pages/ProductsPage";
import CartPage from "./pages/CartPage";
import OrderPage from "./pages/OrderPage";
import MyOrdersPage from "./pages/MyOrdersPage";
import ManagementOrdersPage from "./pages/ManagementOrdersPage";
import ManagementSingleOrderPage from "./pages/ManagementSingleOrderPage";

export default function App() {
  // The cart lives only in the frontend: the order is created at checkout
  const [cart, setCart] = useState<CartItem[]>([]);

  // Remembered between visits, so "My orders" knows who the customer is
  const [email, setEmail] = useState(
    () => localStorage.getItem("customerEmail") ?? "",
  );
  useEffect(() => {
    localStorage.setItem("customerEmail", email);
  }, [email]);

  const cartSize = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <BrowserRouter>
      <header className="container">
        <nav>
          <ul>
            <li>
              <strong>Orders</strong>
            </li>
          </ul>
          <ul>
            <li>
              <Link to="/">Products</Link>
            </li>
            <li>
              <Link to="/cart">
                Cart{" "}
                {cartSize > 0 && <span className="cart-count">{cartSize}</span>}
              </Link>
            </li>
            <li>
              <Link to="/orders">My orders</Link>
            </li>
            <li>
              <Link to="/management">Management</Link>
            </li>
          </ul>
        </nav>
      </header>

      <main className="container">
        <Routes>
          <Route
            path="/"
            element={<ProductsPage cart={cart} setCart={setCart} />}
          />
          <Route
            path="/cart"
            element={
              <CartPage
                cart={cart}
                setCart={setCart}
                email={email}
                setEmail={setEmail}
              />
            }
          />
          <Route path="/orders/:id" element={<OrderPage email={email} />} />
          <Route
            path="/orders"
            element={<MyOrdersPage email={email} setEmail={setEmail} />}
          />
          <Route path="/management" element={<ManagementOrdersPage />} />
          <Route
            path="/management/orders/:id"
            element={<ManagementSingleOrderPage />}
          />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

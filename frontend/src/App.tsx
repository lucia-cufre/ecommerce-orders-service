import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { useEffect, useState } from "react";
import type { CartItem } from "./api";
import ProductsPage from "./pages/ProductsPage";
import OrderPage from "./pages/OrderPage";
import MyOrdersPage from "./pages/MyOrdersPage";

export default function App() {
  // The cart lives only in the frontend: the order is created at checkout
  const [cart, setCart] = useState<CartItem[]>([]);

  // Remembered between visits, so "My orders" knows who the customer is
  const [email, setEmail] = useState(() => localStorage.getItem("customerEmail") ?? "");
  useEffect(() => {
    localStorage.setItem("customerEmail", email);
  }, [email]);

  return (
    <BrowserRouter>
      <header className="container">
        <nav>
          <ul>
            <li><strong>Orders</strong></li>
          </ul>
          <ul>
            <li><Link to="/">Products</Link></li>
            <li><Link to="/orders">My orders</Link></li>
            <li><Link to="/management">Management</Link></li>
          </ul>
        </nav>
      </header>

      <main className="container">
        <Routes>
          <Route
            path="/"
            element={<ProductsPage cart={cart} setCart={setCart} email={email} setEmail={setEmail} />}
          />
          <Route path="/orders/:id" element={<OrderPage email={email} />} />
          <Route path="/orders" element={<MyOrdersPage email={email} setEmail={setEmail} />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

import { request } from "./client";
import type { Product } from "./types";

export const getProducts = () => request<Product[]>("/products");

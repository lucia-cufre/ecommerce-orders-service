import { prisma } from "../../lib/prisma";

// Returns whether each product can be bought, not the exact stock, since customers don't need to know how many units are left.
export async function listProducts() {
  const products = await prisma.product.findMany({ orderBy: { name: "asc" } });

  return products.map((product) => ({
    id: product.id,
    name: product.name,
    shortDescription: product.shortDescription,
    category: product.category,
    priceGbpMinor: product.priceGbpMinor,
    priceEurMinor: product.priceEurMinor,
    available: product.inStock > 0 || product.allowSellingWhenOutOfStock,
  }));
}
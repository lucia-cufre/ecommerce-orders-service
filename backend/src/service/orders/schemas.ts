import { z } from "zod";

export const createOrderSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  couponCode: z.string().trim().min(1).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive().max(100),
      }),
    )
    .min(1, { message: "The order must have at least one product" })
    .refine(
      (items) => new Set(items.map((item) => item.productId)).size === items.length,
      { message: "Each product can only appear once in an order" },
    ),
});

export type CreateOrderBody = z.infer<typeof createOrderSchema>;
import { z } from "zod";

export function validationErrorDetails(error: z.ZodError) {
  return z.flattenError(error);
}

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

// Management: all filters optional
export const listOrdersDataSchema = z.object({
  email: z.string().trim().toLowerCase().email().optional(),
  paymentStatus: z
    .enum(["pending", "paid", "expired", "refund_pending", "refunded"])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListOrdersData = z.infer<typeof listOrdersDataSchema>;

export const customerEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export const customerOrdersDataSchema = listOrdersDataSchema.extend(
  customerEmailSchema.shape,
);

export const orderIdSchema = z.string().uuid();

// Simulated payment: the client chooses whether the attempt succeeds or fails
export const paymentBodySchema = z.object({
  success: z.boolean(),
});
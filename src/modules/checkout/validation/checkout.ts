import { z } from "zod";

export const checkoutRequestSchema = z.object({
  idempotencyKey: z.uuid(),
  marketCode: z.string().trim().min(2).max(32),
  currencyCode: z.string().trim().length(3).regex(/^[A-Z]{3}$/),
  customer: z.object({
    name: z.string().trim().min(2).max(160),
    email: z.email().max(254),
    phone: z.string().trim().min(7).max(32).regex(/^\+?[0-9 ().-]+$/),
  }),
  delivery: z.object({
    addressLine1: z.string().trim().min(5).max(200),
    addressLine2: z.string().trim().max(200).optional().default(""),
    city: z.string().trim().min(2).max(120),
    state: z.string().trim().min(2).max(120),
    postalCode: z.string().trim().max(24).optional().default(""),
    countryCode: z.literal("NG"),
    notes: z.string().trim().max(1000).optional().default(""),
  }),
  items: z.array(z.object({
    variantId: z.uuid(),
    quantity: z.number().int().min(1).max(99),
  })).min(1).max(50),
}).superRefine((value, context) => {
  const quantities = new Map<string, number>();
  for (const [index, item] of value.items.entries()) {
    const total = (quantities.get(item.variantId) ?? 0) + item.quantity;
    quantities.set(item.variantId, total);
    if (total > 99) {
      context.addIssue({
        code: "custom",
        path: ["items", index, "quantity"],
        message: "A variant cannot have more than 99 units in one order",
      });
    }
  }
});

export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;

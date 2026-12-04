import { z } from "zod";

export const createMarketPriceListInputSchema = z.object({
  marketId: z.uuid(),
  currencyCode: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  code: z.string().trim().toUpperCase().min(2).max(48).regex(/^[A-Z0-9][A-Z0-9_-]*$/),
  name: z.string().trim().min(2).max(100),
  isDefault: z.boolean().default(false),
});

export const setVariantPriceInputSchema = z.object({
  priceListId: z.uuid(),
  variantId: z.uuid(),
  amountMinor: z.number().int().safe().min(1),
  compareAtMinor: z.number().int().safe().min(1).nullable().optional(),
}).superRefine((input, context) => {
  if (input.compareAtMinor !== undefined && input.compareAtMinor !== null &&
      input.compareAtMinor <= input.amountMinor) {
    context.addIssue({
      code: "custom",
      path: ["compareAtMinor"],
      message: "The compare-at price must be greater than the selling price",
    });
  }
});

export type CreateMarketPriceListInput = z.infer<typeof createMarketPriceListInputSchema>;
export type SetVariantPriceInput = z.infer<typeof setVariantPriceInputSchema>;

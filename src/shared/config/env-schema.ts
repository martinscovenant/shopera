import { z } from "zod";

export const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required for database commands"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must contain at least 32 characters"),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  PAYSTACK_SECRET_KEY: z.string().optional(),
  PAYSTACK_PUBLIC_KEY: z.string().optional(),
  PAYSTACK_PASS_FEES_TO_CUSTOMERS: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  SHOPERA_DEFAULT_DELIVERY_FEE_NGN_MINOR: z.string()
    .regex(/^\d+$/, "SHOPERA_DEFAULT_DELIVERY_FEE_NGN_MINOR must be a non-negative integer")
    .optional(),
  CRON_SECRET: z.string().min(32).optional(),
  INTERNATIONAL_PAYMENT_PROVIDER: z.string().optional(),
});

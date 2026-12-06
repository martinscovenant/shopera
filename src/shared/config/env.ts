import { environmentSchema } from "./env-schema";

const parsedEnvironment = environmentSchema.safeParse({
  NODE_ENV: process.env.NODE_ENV,
  APP_URL: process.env.APP_URL,
  DATABASE_URL: process.env.DATABASE_URL,
  SESSION_SECRET: process.env.SESSION_SECRET,
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
  PAYSTACK_SECRET_KEY: process.env.PAYSTACK_SECRET_KEY,
  PAYSTACK_PUBLIC_KEY: process.env.PAYSTACK_PUBLIC_KEY,
  PAYSTACK_PASS_FEES_TO_CUSTOMERS: process.env.PAYSTACK_PASS_FEES_TO_CUSTOMERS,
  SHOPERA_DEFAULT_DELIVERY_FEE_NGN_MINOR: process.env.SHOPERA_DEFAULT_DELIVERY_FEE_NGN_MINOR,
  CRON_SECRET: process.env.CRON_SECRET,
  INTERNATIONAL_PAYMENT_PROVIDER: process.env.INTERNATIONAL_PAYMENT_PROVIDER,
});

if (!parsedEnvironment.success) {
  const details = parsedEnvironment.error.issues
    .map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");

  throw new Error([
    "Shopera environment configuration is invalid.",
    "Create a .env.local file in the repository root (copy .env.example) and set the required values.",
    "DATABASE_URL must point to your existing local shopera_dev database.",
    "SESSION_SECRET must be a private random string of at least 32 characters.",
    "",
    details,
  ].join("\n"));
}

export const env = parsedEnvironment.data;

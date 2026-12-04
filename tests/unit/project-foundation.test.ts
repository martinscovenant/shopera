import { describe, expect, it } from "vitest";
import { environmentSchema } from "../../src/shared/config/env-schema";

const validEnvironment = {
  NODE_ENV: "test",
  APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/shopera_test",
  SESSION_SECRET: "a-secure-test-secret-with-at-least-32-characters",
};

describe("Shopera environment contract", () => {
  it("accepts a complete local test configuration", () => {
    expect(environmentSchema.safeParse(validEnvironment).success).toBe(true);
  });

  it("rejects a missing database URL", () => {
    const incomplete = { ...validEnvironment };
    delete (incomplete as Partial<typeof validEnvironment>).DATABASE_URL;
    expect(environmentSchema.safeParse(incomplete).success).toBe(false);
  });

  it("rejects a short session secret", () => {
    expect(environmentSchema.safeParse({ ...validEnvironment, SESSION_SECRET: "short" }).success).toBe(false);
  });
});

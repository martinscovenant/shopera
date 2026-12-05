import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const { env } = await import("@/shared/config/env");
  if (!env.CRON_SECRET) {
    return NextResponse.json({ error: "Checkout expiry job is not configured." }, { status: 503 });
  }
  const authorization = request.headers.get("authorization");
  if (authorization !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const { expirePendingCheckouts } = await import("@/modules/orders/services/orders");
    const expired = await expirePendingCheckouts();
    return NextResponse.json({ expired });
  } catch {
    return NextResponse.json({ error: "Pending checkouts could not be expired." }, { status: 500 });
  }
}

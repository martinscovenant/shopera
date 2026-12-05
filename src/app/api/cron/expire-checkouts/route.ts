import { NextResponse } from "next/server";
import { expirePendingCheckouts } from "@/modules/orders/services/orders";
import { env } from "@/shared/config/env";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!env.CRON_SECRET) {
    return NextResponse.json({ error: "Checkout expiry job is not configured." }, { status: 503 });
  }
  const authorization = request.headers.get("authorization");
  if (authorization !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const expired = await expirePendingCheckouts();
    return NextResponse.json({ expired });
  } catch {
    return NextResponse.json({ error: "Pending checkouts could not be expired." }, { status: 500 });
  }
}

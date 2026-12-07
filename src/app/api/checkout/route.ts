import { Polar } from "@polar-sh/sdk";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPolarServer, getProProductId } from "@/lib/polar";

async function createCheckoutSession(
  accessToken: string,
  server: "production" | "sandbox",
  params: {
    products: string[];
    successUrl: string;
    externalCustomerId: string;
    customerEmail?: string;
  }
) {
  const polar = new Polar({ accessToken, server });
  return polar.checkouts.create({
    products: params.products,
    successUrl: params.successUrl,
    customerExternalId: params.externalCustomerId,
    ...(params.customerEmail ? { customerEmail: params.customerEmail } : {}),
  });
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", "/dashboard/settings");
    return NextResponse.redirect(loginUrl);
  }

  const accessToken = process.env.POLAR_ACCESS_TOKEN?.trim();
  const productParam =
    request.nextUrl.searchParams.get("products") || getProProductId();

  if (!accessToken || !productParam) {
    return NextResponse.redirect(
      new URL("/dashboard/settings?checkout=not_configured", request.url)
    );
  }

  // Always prefer live request origin (https://...) so Polar Production never rejects localhost
  const origin = request.nextUrl.origin.replace(/\/$/, "");
  const payload = {
    products: [productParam],
    successUrl: `${origin}/dashboard?upgraded=true`,
    externalCustomerId: user.id,
    customerEmail: user.email ?? undefined,
  };

  const preferredServer = getPolarServer();
  const fallbackServer: "production" | "sandbox" =
    preferredServer === "production" ? "sandbox" : "production";

  try {
    const session = await createCheckoutSession(
      accessToken,
      preferredServer,
      payload
    );
    return NextResponse.redirect(session.url);
  } catch {
    // Auto-retry against the alternate Polar environment in case POLAR_SERVER env var is mismatched
    try {
      const session = await createCheckoutSession(
        accessToken,
        fallbackServer,
        payload
      );
      return NextResponse.redirect(session.url);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message.slice(0, 140) : "Checkout failed";
      const errUrl = new URL("/dashboard/settings", request.url);
      errUrl.searchParams.set("checkout_error", msg);
      return NextResponse.redirect(errUrl);
    }
  }
}

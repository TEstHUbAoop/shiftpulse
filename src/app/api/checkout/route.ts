import { Checkout } from "@polar-sh/nextjs";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPolarServer, getProProductId } from "@/lib/polar";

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

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin
  ).replace(/\/$/, "");

  const url = new URL(request.url);
  if (!url.searchParams.get("products")) {
    const defaultProduct = getProProductId();
    if (defaultProduct) {
      url.searchParams.set("products", defaultProduct);
    }
  }
  url.searchParams.set("customerExternalId", user.id);
  if (user.email) {
    url.searchParams.set("customerEmail", user.email);
  }

  const enrichedRequest = new NextRequest(url.toString(), {
    headers: request.headers,
  });

  const handler = Checkout({
    accessToken: process.env.POLAR_ACCESS_TOKEN,
    successUrl: `${appUrl}/dashboard?upgraded=true`,
    returnUrl: `${appUrl}/dashboard/settings`,
    server: getPolarServer(),
  });

  return handler(enrichedRequest);
}

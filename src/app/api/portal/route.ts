import { CustomerPortal } from "@polar-sh/nextjs";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPolarServer } from "@/lib/polar";

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("polar_customer_id")
    .eq("id", user.id)
    .single();

  if (!profile?.polar_customer_id) {
    return NextResponse.redirect(
      new URL("/dashboard/settings?portal=no_customer", request.url)
    );
  }

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin
  ).replace(/\/$/, "");

  const handler = CustomerPortal({
    accessToken: process.env.POLAR_ACCESS_TOKEN ?? "",
    server: getPolarServer(),
    returnUrl: `${appUrl}/dashboard/settings`,
    getCustomerId: async () => profile.polar_customer_id as string,
  });

  return handler(request);
}

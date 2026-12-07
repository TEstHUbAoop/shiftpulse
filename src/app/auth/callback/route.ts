import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") || "/dashboard";
  const driveRequested = searchParams.get("drive") === "1";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.session && data.user) {
      const providerRefreshToken = data.session.provider_refresh_token;
      const providerToken = data.session.provider_token;

      // Capture Google OAuth refresh token when user connects Google Drive
      if (providerRefreshToken || (driveRequested && providerToken)) {
        await supabase
          .from("profiles")
          .update({
            google_drive_connected: true,
            ...(providerRefreshToken
              ? { google_refresh_token: providerRefreshToken }
              : {}),
          })
          .eq("id", data.user.id);
      }

      const redirectUrl = new URL(next, origin);
      if (driveRequested) {
        redirectUrl.searchParams.set("drive_connected", "true");
      }
      return NextResponse.redirect(redirectUrl);
    }
  }

  return NextResponse.redirect(new URL("/login?error=auth_callback_failed", origin));
}

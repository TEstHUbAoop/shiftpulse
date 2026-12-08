import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const mode = request.nextUrl.searchParams.get("mode") === "login" ? "login" : "drive";
  const nextPath = request.nextUrl.searchParams.get("next") || "/dashboard";
  const includeDrive =
    mode === "drive" || request.nextUrl.searchParams.get("drive") === "1";

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    const fallbackUrl =
      mode === "login"
        ? `/login?error=${encodeURIComponent("Google sign-in keys are not configured on the server yet.")}`
        : `/dashboard/settings?status=${encodeURIComponent("Google Drive OAuth keys (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) are not configured on the server yet.")}`;
    return NextResponse.redirect(new URL(fallbackUrl, origin));
  }

  let userId: string | undefined;
  if (mode === "drive") {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.redirect(
        new URL("/login?next=/dashboard/settings", origin)
      );
    }
    userId = user.id;
  }

  const redirectUri = `${origin}/api/google/callback`;
  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    redirectUri
  );

  const scopes: string[] = [];
  if (mode === "login") {
    scopes.push("openid", "email", "profile");
  }
  if (includeDrive) {
    scopes.push("https://www.googleapis.com/auth/drive.file");
  }

  const statePayload = Buffer.from(
    JSON.stringify({ mode, next: nextPath, drive: includeDrive, uid: userId })
  ).toString("base64url");

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: includeDrive ? "offline" : "online",
    prompt: includeDrive ? "consent" : "select_account",
    scope: scopes,
    state: statePayload,
  });

  return NextResponse.redirect(authUrl);
}

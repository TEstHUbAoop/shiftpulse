import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  const errorParam = request.nextUrl.searchParams.get("error");

  if (errorParam) {
    return NextResponse.redirect(
      new URL(
        "/dashboard/settings?status=" +
          encodeURIComponent(`Google Drive authorization cancelled: ${errorParam}`),
        origin
      )
    );
  }

  if (!code) {
    return NextResponse.redirect(
      new URL(
        "/dashboard/settings?status=" +
          encodeURIComponent("Missing Google authorization code."),
        origin
      )
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(
      new URL("/login?next=/dashboard/settings", origin)
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL(
        "/dashboard/settings?status=" +
          encodeURIComponent("Google OAuth environment variables are missing."),
        origin
      )
    );
  }

  try {
    const redirectUri = `${origin}/api/google/callback`;
    const oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      redirectUri
    );

    const { tokens } = await oauth2Client.getToken(code);

    const updatePayload: {
      google_drive_connected: boolean;
      google_refresh_token?: string;
    } = {
      google_drive_connected: true,
    };

    if (tokens.refresh_token) {
      updatePayload.google_refresh_token = tokens.refresh_token;
    }

    const { error } = await supabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", user.id);

    if (error) {
      return NextResponse.redirect(
        new URL(
          "/dashboard/settings?status=" +
            encodeURIComponent("Could not save Google Drive connection."),
          origin
        )
      );
    }

    return NextResponse.redirect(
      new URL("/dashboard/settings?drive_connected=true", origin)
    );
  } catch (err) {
    console.error("[Google Drive OAuth Callback Error]", err);
    return NextResponse.redirect(
      new URL(
        "/dashboard/settings?status=" +
          encodeURIComponent(
            "Google Drive connection failed. Make sure https://shiftpulse-drab.vercel.app/api/google/callback is added to Authorized Redirect URIs in Google Cloud Console."
          ),
        origin
      )
    );
  }
}

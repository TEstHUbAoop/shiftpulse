import { NextRequest, NextResponse } from "next/server";
import { google } from "googleapis";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

interface OAuthState {
  mode?: "login" | "drive";
  next?: string;
  drive?: boolean;
  uid?: string;
}

function parseState(raw: string | null): OAuthState {
  if (!raw) return { mode: "drive" };
  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    const parsed = JSON.parse(decoded) as OAuthState;
    return parsed && typeof parsed === "object" ? parsed : { mode: "drive" };
  } catch {
    return { mode: "drive" };
  }
}

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const code = request.nextUrl.searchParams.get("code");
  const errorParam = request.nextUrl.searchParams.get("error");
  const state = parseState(request.nextUrl.searchParams.get("state"));
  const isLogin = state.mode === "login";
  const nextPath =
    state.next && state.next.startsWith("/") ? state.next : "/dashboard";

  if (errorParam) {
    const dest = isLogin
      ? `/login?error=${encodeURIComponent(`Google sign-in cancelled: ${errorParam}`)}`
      : `/dashboard/settings?status=${encodeURIComponent(`Google Drive authorization cancelled: ${errorParam}`)}`;
    return NextResponse.redirect(new URL(dest, origin));
  }

  if (!code) {
    const dest = isLogin
      ? `/login?error=${encodeURIComponent("Missing Google authorization code.")}`
      : `/dashboard/settings?status=${encodeURIComponent("Missing Google authorization code.")}`;
    return NextResponse.redirect(new URL(dest, origin));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    const dest = isLogin
      ? `/login?error=${encodeURIComponent("Google OAuth keys are not configured.")}`
      : `/dashboard/settings?status=${encodeURIComponent("Google OAuth environment variables are missing.")}`;
    return NextResponse.redirect(new URL(dest, origin));
  }

  try {
    const redirectUri = `${origin}/api/google/callback`;
    const oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      redirectUri
    );

    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // MODE 1: Direct Google Sign-In (works even when Supabase Google provider toggle is OFF)
    if (isLogin) {
      const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
      const { data: googleUser } = await oauth2.userinfo.get();
      const email = googleUser.email?.trim().toLowerCase();
      const fullName = googleUser.name?.trim() || email?.split("@")[0] || "ShiftPulse User";

      if (!email) {
        return NextResponse.redirect(
          new URL(
            `/login?error=${encodeURIComponent("Google account did not return an email address.")}`,
            origin
          )
        );
      }

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!supabaseUrl || !serviceRoleKey) {
        return NextResponse.redirect(
          new URL(
            `/login?error=${encodeURIComponent("Server auth configuration missing.")}`,
            origin
          )
        );
      }

      const admin = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });

      // Ensure user exists in Supabase Auth (ignore "already registered" error)
      await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

      // Generate a one-time magiclink token and exchange it into a real SSR session cookie
      const { data: linkData, error: linkErr } =
        await admin.auth.admin.generateLink({
          type: "magiclink",
          email,
        });

      const tokenHash = linkData?.properties?.hashed_token;
      if (linkErr || !tokenHash) {
        console.error("[Google Login generateLink error]", linkErr);
        return NextResponse.redirect(
          new URL(
            `/login?error=${encodeURIComponent("Could not complete Google sign-in session.")}`,
            origin
          )
        );
      }

      const supabase = await createClient();
      const { data: verifyData, error: verifyErr } =
        await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: "magiclink",
        });

      if (verifyErr || !verifyData.user) {
        console.error("[Google Login verifyOtp error]", verifyErr);
        return NextResponse.redirect(
          new URL(
            `/login?error=${encodeURIComponent("Could not establish your session. Please try again.")}`,
            origin
          )
        );
      }

      // Update full_name & optional Drive refresh token on profile
      const profileUpdate: Record<string, unknown> = {};
      if (fullName) profileUpdate.full_name = fullName;
      if (state.drive && tokens.refresh_token) {
        profileUpdate.google_drive_connected = true;
        profileUpdate.google_refresh_token = tokens.refresh_token;
      }
      if (Object.keys(profileUpdate).length > 0) {
        await admin
          .from("profiles")
          .update(profileUpdate)
          .eq("id", verifyData.user.id);
      }

      return NextResponse.redirect(new URL(nextPath, origin));
    }

    // MODE 2: Connect Google Drive from Settings (user already signed in)
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.redirect(
        new URL("/login?next=/dashboard/settings", origin)
      );
    }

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
    console.error("[Google OAuth Callback Error]", err);
    const msg =
      "Google authorization failed. Verify that https://shiftpulse-drab.vercel.app/api/google/callback is added to Authorized Redirect URIs in Google Cloud Console.";
    const dest = isLogin
      ? `/login?error=${encodeURIComponent(msg)}`
      : `/dashboard/settings?status=${encodeURIComponent(msg)}`;
    return NextResponse.redirect(new URL(dest, origin));
  }
}

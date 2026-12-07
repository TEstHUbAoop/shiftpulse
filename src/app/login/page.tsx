"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isDisposableEmail } from "@/lib/plans";
import { BrandMark } from "@/components/BrandMark";

const GOOGLE_AUTH_ENABLED =
  process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode") === "signup" ? "signup" : "login";
  const nextPath = searchParams.get("next") || "/dashboard";

  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [includeDriveScope, setIncludeDriveScope] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(
    searchParams.get("error")
      ? {
          type: "error",
          text: "Authentication callback failed. Please try signing in again.",
        }
      : null
  );

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (mode === "signup" && isDisposableEmail(email)) {
      setFeedback({
        type: "error",
        text: "Disposable or temporary email addresses are not allowed. Please use your real work or personal email.",
      });
      return;
    }

    setLoading(true);
    const supabase = createClient();

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() || email.split("@")[0] },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });

      setLoading(false);
      if (error) {
        setFeedback({ type: "error", text: error.message });
        return;
      }

      if (data.session) {
        router.push(nextPath);
        router.refresh();
      } else {
        setFeedback({
          type: "success",
          text: "Account created! Please check your email inbox and click the confirmation link before signing in.",
        });
        setMode("login");
      }
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);
    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }

    router.push(nextPath);
    router.refresh();
  }

  async function handleGoogleSignIn() {
    if (!GOOGLE_AUTH_ENABLED) {
      setFeedback({
        type: "error",
        text: "Google sign-in is currently disabled. Please sign in with your email and password below.",
      });
      return;
    }

    setLoading(true);
    setFeedback(null);
    const supabase = createClient();

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        ...(includeDriveScope
          ? {
              scopes: "https://www.googleapis.com/auth/drive.file",
              queryParams: { access_type: "offline", prompt: "consent" },
            }
          : {}),
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}${includeDriveScope ? "&drive=1" : ""}`,
      },
    });

    if (error) {
      setLoading(false);
      setFeedback({ type: "error", text: error.message });
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-12">
      {/* Left Editorial Brand Panel */}
      <div className="hidden flex-col justify-between bg-[#101828] p-10 text-white lg:col-span-5 lg:flex xl:p-12">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark size="sm" inverted />
          <span className="font-heading text-[15px] font-bold tracking-tight">
            ShiftPulse
          </span>
        </Link>

        <div className="max-w-sm">
          <h2 className="text-2xl font-bold leading-snug tracking-tight text-white">
            Verified work logs your international clients actually trust.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#98A2B3]">
            Clock in, check off deliverables, and let ShiftPulse email your
            standup and log your cross-border PHP income automatically.
          </p>

          <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.04] p-5">
            <div className="flex items-center justify-between text-xs text-[#98A2B3]">
              <span>Dispatched Standup</span>
              <span className="tabular-mono text-[#6CE9A6]">06h 30m · $117.00</span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-[#EAECF0]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#6CE9A6]" />
                <span>Cleared 32 Zendesk &amp; Shopify tickets</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#6CE9A6]" />
                <span>Sent verified link to sarah@northstar.co</span>
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-[#667085]">
          Zero screenshot spyware · Encrypted via Supabase RLS
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex flex-col items-center justify-center px-4 py-12 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-[380px]">
          <Link href="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <BrandMark size="sm" />
            <span className="font-heading text-base font-bold text-[#101828]">
              ShiftPulse
            </span>
          </Link>

          <h1 className="text-2xl font-bold tracking-tight text-[#101828]">
            {mode === "login" ? "Sign in" : "Create your account"}
          </h1>
          <p className="mt-1.5 text-sm text-[#667085]">
            {mode === "login"
              ? "Welcome back. Enter your email and password to continue."
              : "Start free with 1 client and 10 tracked shifts per month."}
          </p>

          {feedback && (
            <div
              className={`mt-5 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === "error"
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Google OAuth (only shown when enabled in Supabase & env) */}
          {GOOGLE_AUTH_ENABLED && (
            <>
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-[#D0D5DD] bg-white px-4 py-2.5 text-sm font-semibold text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition hover:bg-[#F9FAFB] disabled:opacity-50"
                >
                  <GoogleIcon />
                  Continue with Google
                </button>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-[#667085]">
                  <input
                    type="checkbox"
                    checked={includeDriveScope}
                    onChange={(e) => setIncludeDriveScope(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#101828]"
                  />
                  <span>Include Google Drive permission for auto-shared docs</span>
                </label>
              </div>

              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#EAECF0]" />
                <span className="text-xs text-[#98A2B3]">or</span>
                <div className="h-px flex-1 bg-[#EAECF0]" />
              </div>
            </>
          )}

          <form onSubmit={handleEmailAuth} className="mt-6 space-y-4">
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-medium text-[#344054]">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Maria Santos"
                  className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] px-3.5 py-2.5 text-sm text-[#101828] outline-none focus:border-[#101828]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#344054]">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] px-3.5 py-2.5 text-sm text-[#101828] outline-none focus:border-[#101828]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] px-3.5 py-2.5 text-sm text-[#101828] outline-none focus:border-[#101828]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#101828] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_2px_rgba(16,24,40,0.12)] transition hover:bg-[#1D2939] disabled:opacity-50"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#667085]">
            {mode === "login" ? (
              <>
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setMode("signup");
                  }}
                  className="font-semibold text-[#101828] hover:underline"
                >
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setMode("login");
                  }}
                  className="font-semibold text-[#101828] hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-white text-sm text-[#667085]">
          Loading...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

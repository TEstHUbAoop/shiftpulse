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
    <div className="grid min-h-screen grid-cols-1 bg-[#F3F5F8] text-slate-900 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="executive-hero-bg hidden flex-col justify-between p-10 text-white lg:col-span-5 lg:flex xl:p-12">
        <Link href="/" className="flex items-center gap-3">
          <BrandMark size="md" />
          <span className="font-heading text-lg font-bold tracking-tight text-white">
            ShiftPulse
          </span>
        </Link>

        <div className="max-w-sm">
          <h2 className="text-2xl font-bold leading-snug tracking-tight text-white">
            Verified work logs your international clients actually trust.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Zero screenshot spyware. Clock in, log timestamped Pulse Check-ins,
            and send verified reports your client can approve in one click.
          </p>

          <div className="mt-8 rounded-2xl border border-white/15 bg-white/[0.06] p-5 backdrop-blur-sm">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Verified Shift Report</span>
              <span className="tabular-mono font-semibold text-emerald-400">
                06h 30m · $117.00
              </span>
            </div>
            <div className="mt-3 space-y-2 text-xs text-slate-100">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>3 timestamped Pulse Check-ins with proof links</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>Approved by sarah@northstar.co</span>
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-400">
          Zero screenshot spyware · Protected by Supabase RLS
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="flex flex-col items-center justify-center px-4 py-12 sm:px-8 lg:col-span-7">
        <div className="surface-card w-full max-w-[420px] rounded-2xl p-8">
          <Link href="/" className="mb-6 flex items-center gap-2.5 lg:hidden">
            <BrandMark size="sm" />
            <span className="font-heading text-lg font-bold text-slate-900">
              ShiftPulse
            </span>
          </Link>

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {mode === "login" ? "Sign in" : "Create your account"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {mode === "login"
              ? "Welcome back. Enter your email and password to continue."
              : "Start free with 1 client and 10 tracked shifts per month."}
          </p>

          {feedback && (
            <div
              className={`mt-5 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === "error"
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {GOOGLE_AUTH_ENABLED && (
            <>
              <div className="mt-6 space-y-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <GoogleIcon />
                  Continue with Google
                </button>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={includeDriveScope}
                    onChange={(e) => setIncludeDriveScope(e.target.checked)}
                    className="h-3.5 w-3.5 accent-emerald-600"
                  />
                  <span>Include Google Drive permission for auto-shared docs</span>
                </label>
              </div>

              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-400">or</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>
            </>
          )}

          <form onSubmit={handleEmailAuth} className="mt-6 space-y-4">
            {mode === "signup" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Maria Santos"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-600">
            {mode === "login" ? (
              <>
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setMode("signup");
                  }}
                  className="font-bold text-slate-900 hover:underline"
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
                  className="font-bold text-slate-900 hover:underline"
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
        <div className="flex min-h-screen items-center justify-center bg-[#090B10] text-sm text-slate-400">
          Loading...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

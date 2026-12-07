"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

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
    setLoading(true);
    setFeedback(null);

    const supabase = createClient();

    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email,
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

      setFeedback({
        type: "success",
        text: "Account created! Check your email to confirm, or sign in if email confirmation is disabled.",
      });
      router.push(nextPath);
      router.refresh();
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F9FA] px-4 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#101828] text-xs font-bold text-white">
          SP
        </div>
        <span className="font-heading text-lg font-bold tracking-tight text-[#101828]">
          ShiftPulse
        </span>
      </Link>

      <div className="w-full max-w-md rounded-lg border border-[#E4E7EC] bg-white p-7 shadow-sm">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-[#101828]">
            {mode === "login" ? "Sign in to ShiftPulse" : "Create your account"}
          </h1>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#067647]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure
          </span>
        </div>
        <p className="mt-1 text-xs text-[#475467]">
          {mode === "login"
            ? "Access your shift timer, automated standups, and cross-border ledger."
            : "Start free with 1 international client and automated boss standup emails."}
        </p>

        {feedback && (
          <div
            className={`mt-4 rounded-md border px-3.5 py-2.5 text-xs font-medium ${
              feedback.type === "error"
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-[#ABEFC6] bg-[#ECFDF3] text-[#067647]"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Google OAuth */}
        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-[#E4E7EC] bg-white px-4 py-2.5 text-sm font-semibold text-[#101828] transition hover:bg-[#F8F9FA] disabled:opacity-50"
          >
            Continue with Google
          </button>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-[#475467]">
            <input
              type="checkbox"
              checked={includeDriveScope}
              onChange={(e) => setIncludeDriveScope(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#175CD3]"
            />
            <span>
              Also grant <span className="font-mono">drive.file</span> access
              for optional Google Drive standup auto-share
            </span>
          </label>
        </div>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E4E7EC]" />
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#98A2B3]">
            Or email
          </span>
          <div className="h-px flex-1 bg-[#E4E7EC]" />
        </div>

        <form onSubmit={handleEmailAuth} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label className="block text-xs font-semibold text-[#101828]">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Maria Santos"
                className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm outline-none focus:border-[#101828]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#101828]">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm outline-none focus:border-[#101828]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#101828]">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-md border border-[#E4E7EC] px-3 py-2 text-sm outline-none focus:border-[#101828]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#101828] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D2939] disabled:opacity-50"
          >
            {loading
              ? "Please wait..."
              : mode === "login"
                ? "Sign In"
                : "Create Free Account"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 border-t border-[#E4E7EC] pt-4 text-center text-xs text-[#475467]">
          {mode === "login" ? (
            <>
              New to ShiftPulse?{" "}
              <button
                type="button"
                onClick={() => setMode("signup")}
                className="font-semibold text-[#101828] hover:underline"
              >
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => setMode("login")}
                className="font-semibold text-[#101828] hover:underline"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] text-sm text-[#475467]">
          Loading sign-in...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

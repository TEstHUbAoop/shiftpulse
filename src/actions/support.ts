"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient, requireSuperAdmin } from "@/lib/admin";
import { sendNotificationEmail } from "@/lib/email";
import type {
  AdminThread,
  SupportCategory,
  SupportMessage,
} from "@/types/support";

const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://shiftpulse-drab.vercel.app"
).replace(/\/$/, "");

const sendSchema = z.object({
  body: z.string().trim().min(1, "Type a message first.").max(4000),
  category: z.enum(["question", "feedback", "payment", "bug"]),
});

interface Result<T = undefined> {
  success: boolean;
  error?: string;
  data?: T;
}

async function getAdminNotifyEmail(): Promise<string | null> {
  const envEmail = process.env.ADMIN_NOTIFY_EMAIL?.trim();
  if (envEmail) return envEmail;
  try {
    const admin = getSupabaseAdminClient();
    const { data: adminProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("subscription_status", "super_admin")
      .limit(1)
      .maybeSingle();
    if (!adminProfile) return null;
    const { data } = await admin.auth.admin.getUserById(adminProfile.id);
    return data.user?.email ?? null;
  } catch {
    return null;
  }
}

export async function sendSupportMessage(
  input: z.infer<typeof sendSchema>
): Promise<Result<SupportMessage>> {
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message ?? "Invalid message." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Please sign in to message us." };

  // Basic abuse protection: max 20 user messages per hour
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await supabase
    .from("support_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("sender_role", "user")
    .gte("created_at", hourAgo);
  if ((count ?? 0) >= 20) {
    return { success: false, error: "You're sending messages too quickly. Please wait a bit." };
  }

  const { data, error } = await supabase
    .from("support_messages")
    .insert({
      user_id: user.id,
      sender_role: "user",
      category: parsed.data.category,
      body: parsed.data.body,
      read_by_user: true,
    })
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: error?.message ?? "Could not send message." };
  }

  // Best-effort email alert to the founder (in-app badge always works)
  try {
    const to = await getAdminNotifyEmail();
    if (to) {
      await sendNotificationEmail({
        to,
        subject: `[ShiftPulse ${parsed.data.category}] New message from ${user.email}`,
        heading: `New ${parsed.data.category} message`,
        body: `${user.email} wrote:\n\n${parsed.data.body}`,
        ctaLabel: "Open Inbox",
        ctaUrl: `${APP_URL}/dashboard/admin#inbox`,
      });
    }
  } catch {
    // ignore email failures
  }

  return { success: true, data: data as SupportMessage };
}

export async function getMySupportThread(
  markRead = false
): Promise<Result<{ messages: SupportMessage[]; unread: number }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Authentication required." };

  const { data, error } = await supabase
    .from("support_messages")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(200);

  if (error) return { success: false, error: error.message };

  const messages = (data ?? []) as SupportMessage[];
  let unread = messages.filter(
    (m) => m.sender_role === "admin" && !m.read_by_user
  ).length;

  if (markRead && unread > 0) {
    try {
      const admin = getSupabaseAdminClient();
      await admin
        .from("support_messages")
        .update({ read_by_user: true })
        .eq("user_id", user.id)
        .eq("sender_role", "admin")
        .eq("read_by_user", false);
      unread = 0;
    } catch {
      // ignore
    }
  }

  return { success: true, data: { messages, unread } };
}

// ---------- Super Admin inbox ----------

export async function adminGetUnreadCount(): Promise<number> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) return 0;
  const admin = getSupabaseAdminClient();
  const { count } = await admin
    .from("support_messages")
    .select("id", { count: "exact", head: true })
    .eq("sender_role", "user")
    .eq("read_by_admin", false);
  return count ?? 0;
}

export async function adminGetInbox(): Promise<
  Result<{ threads: AdminThread[]; unreadTotal: number }>
> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) return { success: false, error: "Super Admin access required." };

  const admin = getSupabaseAdminClient();
  const [{ data: msgs }, { data: authList }, { data: profiles }] =
    await Promise.all([
      admin
        .from("support_messages")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1500),
      admin.auth.admin.listUsers({ page: 1, perPage: 500 }),
      admin.from("profiles").select("id, full_name"),
    ]);

  const emailMap = new Map(
    (authList?.users ?? []).map((u) => [u.id, u.email ?? "unknown"])
  );
  const nameMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  const grouped = new Map<string, SupportMessage[]>();
  for (const m of (msgs ?? []) as SupportMessage[]) {
    const arr = grouped.get(m.user_id) ?? [];
    arr.push(m);
    grouped.set(m.user_id, arr);
  }

  const threads: AdminThread[] = Array.from(grouped.entries())
    .map(([userId, list]) => {
      const sorted = [...list].sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      const last = sorted[sorted.length - 1];
      return {
        userId,
        email: emailMap.get(userId) ?? "unknown",
        fullName: nameMap.get(userId) ?? null,
        lastMessage: last.body,
        lastAt: last.created_at,
        lastCategory: last.category as SupportCategory,
        unread: sorted.filter(
          (m) => m.sender_role === "user" && !m.read_by_admin
        ).length,
        messages: sorted.slice(-60),
      };
    })
    .sort((a, b) => {
      if ((b.unread > 0 ? 1 : 0) !== (a.unread > 0 ? 1 : 0)) {
        return (b.unread > 0 ? 1 : 0) - (a.unread > 0 ? 1 : 0);
      }
      return new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime();
    });

  return {
    success: true,
    data: {
      threads,
      unreadTotal: threads.reduce((sum, t) => sum + t.unread, 0),
    },
  };
}

export async function adminMarkThreadRead(userId: string): Promise<Result> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) return { success: false, error: "Super Admin access required." };
  const parsed = z.string().uuid().safeParse(userId);
  if (!parsed.success) return { success: false, error: "Invalid user." };

  const admin = getSupabaseAdminClient();
  const { error } = await admin
    .from("support_messages")
    .update({ read_by_admin: true })
    .eq("user_id", parsed.data)
    .eq("sender_role", "user")
    .eq("read_by_admin", false);
  if (error) return { success: false, error: error.message };
  revalidatePath("/dashboard/admin");
  return { success: true };
}

export async function adminReplyToUser(input: {
  userId: string;
  body: string;
}): Promise<Result<SupportMessage>> {
  const adminUser = await requireSuperAdmin();
  if (!adminUser) return { success: false, error: "Super Admin access required." };

  const parsed = z
    .object({
      userId: z.string().uuid(),
      body: z.string().trim().min(1, "Type a reply first.").max(4000),
    })
    .safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0]?.message ?? "Invalid reply." };
  }

  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("support_messages")
    .insert({
      user_id: parsed.data.userId,
      sender_role: "admin",
      category: "question",
      body: parsed.data.body,
      read_by_admin: true,
      read_by_user: false,
    })
    .select("*")
    .single();

  if (error || !data) {
    return { success: false, error: error?.message ?? "Could not send reply." };
  }

  // Mark the user's messages as handled
  await admin
    .from("support_messages")
    .update({ read_by_admin: true })
    .eq("user_id", parsed.data.userId)
    .eq("sender_role", "user")
    .eq("read_by_admin", false);

  // Best-effort email so users who left the app still see the reply
  try {
    const { data: u } = await admin.auth.admin.getUserById(parsed.data.userId);
    if (u.user?.email) {
      await sendNotificationEmail({
        to: u.user.email,
        subject: "ShiftPulse replied to your message",
        heading: "You have a new reply from ShiftPulse",
        body: parsed.data.body,
        ctaLabel: "Open ShiftPulse",
        ctaUrl: `${APP_URL}/dashboard`,
      });
    }
  } catch {
    // ignore
  }

  revalidatePath("/dashboard/admin");
  return { success: true, data: data as SupportMessage };
}

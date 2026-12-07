import { Webhooks } from "@polar-sh/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";

interface PolarCustomerLike {
  id?: string | null;
  email?: string | null;
  externalId?: string | null;
}

async function resolveProfileId(
  externalCustomerId?: string | null,
  email?: string | null
): Promise<string | null> {
  if (externalCustomerId) return externalCustomerId;
  if (!email) return null;

  const admin = createAdminClient();
  const { data: usersData } = await admin.auth.admin.listUsers();
  const match = usersData?.users.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase()
  );
  return match?.id ?? null;
}

async function activateProEntitlement(
  customer: PolarCustomerLike | undefined,
  fallbackCustomerId?: string | null
) {
  const admin = createAdminClient();
  const polarCustomerId = customer?.id || fallbackCustomerId || null;
  const profileId = await resolveProfileId(
    customer?.externalId,
    customer?.email
  );

  if (profileId) {
    await admin
      .from("profiles")
      .update({
        plan_tier: "pro",
        polar_customer_id: polarCustomerId,
        subscription_status: "active",
      })
      .eq("id", profileId);
  } else if (polarCustomerId) {
    await admin
      .from("profiles")
      .update({
        plan_tier: "pro",
        subscription_status: "active",
      })
      .eq("polar_customer_id", polarCustomerId);
  }
}

async function revokeProEntitlement(
  customer: PolarCustomerLike | undefined,
  fallbackCustomerId?: string | null
) {
  const admin = createAdminClient();
  const polarCustomerId = customer?.id || fallbackCustomerId || null;
  const profileId = await resolveProfileId(
    customer?.externalId,
    customer?.email
  );

  if (profileId) {
    await admin
      .from("profiles")
      .update({
        plan_tier: "free",
        subscription_status: "canceled",
      })
      .eq("id", profileId);
  } else if (polarCustomerId) {
    await admin
      .from("profiles")
      .update({
        plan_tier: "free",
        subscription_status: "canceled",
      })
      .eq("polar_customer_id", polarCustomerId);
  }
}

export const POST = Webhooks({
  webhookSecret: process.env.POLAR_WEBHOOK_SECRET ?? "",
  onOrderPaid: async (payload) => {
    await activateProEntitlement(
      payload.data.customer as PolarCustomerLike | undefined,
      payload.data.customerId
    );
  },
  onSubscriptionActive: async (payload) => {
    await activateProEntitlement(
      payload.data.customer as PolarCustomerLike | undefined,
      payload.data.customerId
    );
  },
  onSubscriptionRevoked: async (payload) => {
    await revokeProEntitlement(
      payload.data.customer as PolarCustomerLike | undefined,
      payload.data.customerId
    );
  },
  onSubscriptionCanceled: async (payload) => {
    await revokeProEntitlement(
      payload.data.customer as PolarCustomerLike | undefined,
      payload.data.customerId
    );
  },
});

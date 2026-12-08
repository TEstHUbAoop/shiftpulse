export type SupportCategory = "question" | "feedback" | "payment" | "bug";

export interface SupportMessage {
  id: string;
  user_id: string;
  sender_role: "user" | "admin";
  category: SupportCategory;
  body: string;
  read_by_admin: boolean;
  read_by_user: boolean;
  created_at: string;
}

export interface AdminThread {
  userId: string;
  email: string;
  fullName: string | null;
  lastMessage: string;
  lastAt: string;
  lastCategory: SupportCategory;
  unread: number;
  messages: SupportMessage[];
}

export interface PaymentConfig {
  polarLive: boolean;
  instructions: string;
  paymentLink: string;
  qrUrl: string;
  maintenanceNote: string;
}

export interface PaymentRequestRow {
  id: string;
  user_id: string;
  plan: "monthly" | "yearly";
  amount: number;
  currency: string;
  method: string;
  reference: string;
  proof_url: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  agreed_terms_at: string;
  reviewed_at: string | null;
  created_at: string;
}

export interface AdminPaymentRow extends PaymentRequestRow {
  email: string;
  fullName: string | null;
}

export const DEFAULT_MAINTENANCE_NOTE =
  "Online card checkout is being finalized while we complete platform upgrades. You can still activate Pro securely right now: message the founder, review the privacy & security terms, and pay through the temporary link or QR below. Your plan is activated as soon as your payment is approved.";

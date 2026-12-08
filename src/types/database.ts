export type BillingCurrency = "USD" | "AUD" | "GBP" | "EUR";
export type RateType = "hourly" | "daily" | "biweekly" | "monthly";
export type ReportFrequency = "per_shift" | "weekly" | "biweekly" | "monthly";
export type PlanTier = "free" | "pro";
export type EmailDeliveryStatus = "pending" | "sent" | "skipped" | "failed";
export type InvoiceStatus = "draft" | "sent" | "paid";

export interface CompletedTask {
  id: string;
  label: string;
  done: boolean;
}

export interface ShiftCheckin {
  id: string;
  timestamp: string;
  note: string;
  proof_url?: string | null;
}

export interface PresencePing {
  id: string;
  timestamp: string;
  status: "confirmed" | "missed";
  source: "prompt" | "auto_activity";
}

export interface Profile {
  id: string;
  full_name: string | null;
  home_timezone: string;
  home_currency: string;
  tin_number: string | null;
  bank_payout_details: string | null;
  google_drive_connected: boolean;
  google_refresh_token: string | null;
  plan_tier: PlanTier;
  polar_customer_id: string | null;
  subscription_status: string;
  created_at: string;
}

export interface Client {
  id: string;
  user_id: string;
  client_name: string;
  company_name: string | null;
  contact_email: string;
  client_timezone: string;
  billing_currency: BillingCurrency;
  hourly_rate: number;
  rate_type: RateType;
  report_frequency?: ReportFrequency;
  last_digest_sent_at?: string | null;
  auto_email_standup: boolean;
  auto_drive_share: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Shift {
  id: string;
  user_id: string;
  client_id: string;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number;
  completed_tasks: CompletedTask[];
  checkins?: ShiftCheckin[];
  presence_pings?: PresencePing[];
  presence_score?: number;
  audit_hash?: string | null;
  is_locked?: boolean;
  handoff_note: string | null;
  public_standup_token: string;
  email_delivery_status: EmailDeliveryStatus;
  drive_file_url: string | null;
  client_approved_at?: string | null;
  is_invoiced: boolean;
  created_at: string;
}

export interface ShiftWithClient extends Shift {
  clients: Pick<
    Client,
    | "id"
    | "client_name"
    | "company_name"
    | "contact_email"
    | "client_timezone"
    | "billing_currency"
    | "hourly_rate"
    | "rate_type"
    | "report_frequency"
    | "auto_email_standup"
    | "auto_drive_share"
  > | null;
}

export interface Invoice {
  id: string;
  user_id: string;
  client_id: string;
  invoice_number: string;
  period_start: string | null;
  period_end: string | null;
  total_hours: number;
  total_foreign_amount: number;
  fx_rate_to_home: number;
  estimated_home_net: number;
  status: InvoiceStatus;
  created_at: string;
}

export interface InvoiceWithClient extends Invoice {
  clients: Pick<
    Client,
    | "id"
    | "client_name"
    | "company_name"
    | "contact_email"
    | "billing_currency"
    | "hourly_rate"
    | "rate_type"
  > | null;
}

export interface PublicStandupReport {
  id: string;
  started_at: string;
  ended_at: string | null;
  duration_minutes: number;
  completed_tasks: CompletedTask[];
  checkins?: ShiftCheckin[];
  presence_pings?: PresencePing[];
  presence_score?: number;
  audit_hash?: string | null;
  is_locked?: boolean;
  handoff_note: string | null;
  public_standup_token: string;
  email_delivery_status: EmailDeliveryStatus;
  drive_file_url: string | null;
  client_approved_at?: string | null;
  client_name: string;
  company_name: string | null;
  client_timezone: string;
  billing_currency: BillingCurrency;
  hourly_rate: number;
  rate_type: RateType;
  worker_name: string;
  worker_timezone: string;
}

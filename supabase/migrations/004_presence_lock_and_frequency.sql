-- 004: Automated Active Presence Heartbeats, Immutable SHA-256 Audit Lock, and Client Report Frequency

alter table public.clients
  add column if not exists report_frequency text not null default 'per_shift'
  check (report_frequency in ('per_shift', 'weekly', 'biweekly', 'monthly'));

alter table public.shifts
  add column if not exists presence_pings jsonb not null default '[]'::jsonb;

alter table public.shifts
  add column if not exists presence_score integer not null default 100
  check (presence_score >= 0 and presence_score <= 100);

alter table public.shifts
  add column if not exists audit_hash text;

alter table public.shifts
  add column if not exists is_locked boolean not null default false;

-- Update public standup RPC to expose tamper-proof presence_score, presence_pings, audit_hash, and is_locked
drop function if exists public.get_public_standup(uuid);
create or replace function public.get_public_standup(p_token uuid)
returns table (
  id uuid,
  started_at timestamptz,
  ended_at timestamptz,
  duration_minutes integer,
  completed_tasks jsonb,
  checkins jsonb,
  presence_pings jsonb,
  presence_score integer,
  audit_hash text,
  is_locked boolean,
  handoff_note text,
  public_standup_token uuid,
  email_delivery_status text,
  drive_file_url text,
  client_approved_at timestamptz,
  client_name text,
  company_name text,
  client_timezone text,
  billing_currency text,
  hourly_rate numeric,
  rate_type text,
  worker_name text,
  worker_timezone text
)
language sql
security definer
set search_path = public
as $$
  select
    s.id,
    s.started_at,
    s.ended_at,
    s.duration_minutes,
    s.completed_tasks,
    s.checkins,
    s.presence_pings,
    s.presence_score,
    s.audit_hash,
    s.is_locked,
    s.handoff_note,
    s.public_standup_token,
    s.email_delivery_status,
    s.drive_file_url,
    s.client_approved_at,
    c.client_name,
    c.company_name,
    c.client_timezone,
    c.billing_currency,
    c.hourly_rate,
    c.rate_type,
    coalesce(p.full_name, 'ShiftPulse Worker') as worker_name,
    p.home_timezone as worker_timezone
  from public.shifts s
  join public.clients c on c.id = s.client_id
  join public.profiles p on p.id = s.user_id
  where s.public_standup_token = p_token
  limit 1;
$$;

grant execute on function public.get_public_standup(uuid) to anon, authenticated;

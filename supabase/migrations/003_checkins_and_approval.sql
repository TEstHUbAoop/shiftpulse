-- 003: Pulse Check-ins (timestamped proof-of-work timeline) + 1-click Client Approval

alter table public.shifts
  add column if not exists checkins jsonb not null default '[]'::jsonb;

alter table public.shifts
  add column if not exists client_approved_at timestamptz;

-- Update public standup RPC to return checkins and client_approved_at
drop function if exists public.get_public_standup(uuid);
create or replace function public.get_public_standup(p_token uuid)
returns table (
  id uuid,
  started_at timestamptz,
  ended_at timestamptz,
  duration_minutes integer,
  completed_tasks jsonb,
  checkins jsonb,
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

-- Allow foreign client (no login) to approve a completed shift by its unique token
create or replace function public.approve_public_standup(p_token uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_approved_at timestamptz;
begin
  update public.shifts
  set client_approved_at = coalesce(client_approved_at, now())
  where public_standup_token = p_token
    and ended_at is not null
  returning client_approved_at into v_approved_at;

  return v_approved_at;
end;
$$;

grant execute on function public.approve_public_standup(uuid) to anon, authenticated;

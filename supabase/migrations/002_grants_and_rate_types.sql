-- 002: Fix table privileges for authenticated/anon roles + add flexible rate_type
-- Fixes "permission denied for table clients" when tables are created via direct Postgres connection

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.clients to authenticated;
grant select, insert, update, delete on table public.shifts to authenticated;
grant select, insert, update, delete on table public.invoices to authenticated;

grant select on table public.profiles to anon;
grant select on table public.clients to anon;
grant select on table public.shifts to anon;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to authenticated, service_role;

-- Add flexible billing rate types (hourly, daily, biweekly / 15-day, monthly)
alter table public.clients
  add column if not exists rate_type text not null default 'hourly'
  check (rate_type in ('hourly', 'daily', 'biweekly', 'monthly'));

-- Default auto_email_standup to false for new clients (Pro-only feature)
alter table public.clients
  alter column auto_email_standup set default false;

-- Update public standup RPC to include rate_type
drop function if exists public.get_public_standup(uuid);
create or replace function public.get_public_standup(p_token uuid)
returns table (
  id uuid,
  started_at timestamptz,
  ended_at timestamptz,
  duration_minutes integer,
  completed_tasks jsonb,
  handoff_note text,
  public_standup_token uuid,
  email_delivery_status text,
  drive_file_url text,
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
    s.handoff_note,
    s.public_standup_token,
    s.email_delivery_status,
    s.drive_file_url,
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

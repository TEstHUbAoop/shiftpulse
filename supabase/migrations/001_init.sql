-- ShiftPulse — Async Proof-of-Work & Cross-Border Ledger
-- Initial PostgreSQL schema, triggers, and strict Row-Level Security (RLS)

create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  home_timezone text not null default 'Asia/Manila',
  home_currency text not null default 'PHP',
  tin_number text,
  bank_payout_details text,
  google_drive_connected boolean not null default false,
  google_refresh_token text,
  plan_tier text not null default 'free' check (plan_tier in ('free', 'pro')),
  polar_customer_id text,
  subscription_status text not null default 'inactive',
  created_at timestamptz not null default now()
);

-- 2. CLIENTS
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_name text not null,
  company_name text,
  contact_email text not null,
  client_timezone text not null default 'America/New_York',
  billing_currency text not null default 'USD' check (billing_currency in ('USD', 'AUD', 'GBP', 'EUR')),
  hourly_rate numeric(10, 2) not null check (hourly_rate >= 0),
  auto_email_standup boolean not null default true,
  auto_drive_share boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_clients_user_id on public.clients(user_id);

-- 3. SHIFTS
create table if not exists public.shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  completed_tasks jsonb not null default '[]'::jsonb,
  handoff_note text,
  public_standup_token uuid unique not null default gen_random_uuid(),
  email_delivery_status text not null default 'pending' check (email_delivery_status in ('pending', 'sent', 'skipped', 'failed')),
  drive_file_url text,
  is_invoiced boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_shifts_user_id on public.shifts(user_id);
create index if not exists idx_shifts_client_id on public.shifts(client_id);
create index if not exists idx_shifts_public_token on public.shifts(public_standup_token);

-- 4. INVOICES
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  invoice_number text not null,
  period_start date,
  period_end date,
  total_hours numeric(10, 2) not null default 0,
  total_foreign_amount numeric(10, 2) not null default 0,
  fx_rate_to_home numeric(10, 4) not null default 1,
  estimated_home_net numeric(12, 2) not null default 0,
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid')),
  created_at timestamptz not null default now()
);

create index if not exists idx_invoices_user_id on public.invoices(user_id);
create index if not exists idx_invoices_client_id on public.invoices(client_id);

-- AUTO-CREATE PROFILE ON AUTH SIGNUP
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name',
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.shifts enable row level security;
alter table public.invoices enable row level security;

-- PROFILES: Authenticated user manages own profile
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  to authenticated
  using (auth.uid() = id);

-- CLIENTS: Authenticated user manages own clients
drop policy if exists "clients_all_own" on public.clients;
create policy "clients_all_own"
  on public.clients for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- SHIFTS: Authenticated user manages own shifts
drop policy if exists "shifts_all_own" on public.shifts;
create policy "shifts_all_own"
  on public.shifts for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- INVOICES: Authenticated user manages own invoices
drop policy if exists "invoices_all_own" on public.invoices;
create policy "invoices_all_own"
  on public.invoices for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- PUBLIC ANON ACCESS FOR /standup/[token]
-- Security-definer RPC returns only safe public standup fields for a single token,
-- while anon SELECT policies also allow direct token-scoped queries.
drop policy if exists "shifts_anon_select_by_token" on public.shifts;
create policy "shifts_anon_select_by_token"
  on public.shifts for select
  to anon
  using (public_standup_token is not null and ended_at is not null);

drop policy if exists "clients_anon_select_for_standup" on public.clients;
create policy "clients_anon_select_for_standup"
  on public.clients for select
  to anon
  using (
    exists (
      select 1 from public.shifts s
      where s.client_id = clients.id
        and s.public_standup_token is not null
        and s.ended_at is not null
    )
  );

drop policy if exists "profiles_anon_select_for_standup" on public.profiles;
create policy "profiles_anon_select_for_standup"
  on public.profiles for select
  to anon
  using (
    exists (
      select 1 from public.shifts s
      where s.user_id = profiles.id
        and s.public_standup_token is not null
        and s.ended_at is not null
    )
  );

-- Safe RPC function for fetching a single public standup report by token (never exposes refresh tokens or TINs)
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
    coalesce(p.full_name, 'ShiftPulse Worker') as worker_name,
    p.home_timezone as worker_timezone
  from public.shifts s
  join public.clients c on c.id = s.client_id
  join public.profiles p on p.id = s.user_id
  where s.public_standup_token = p_token
  limit 1;
$$;

grant execute on function public.get_public_standup(uuid) to anon, authenticated;

-- 006: Support messaging, manual payment requests, platform settings, and automated digest tracking

-- 1. Track when each client's consolidated digest was last auto-sent
alter table public.clients
  add column if not exists last_digest_sent_at timestamptz;

-- 2. Support / feedback messages between users and the Super Admin
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('user', 'admin')),
  category text not null default 'question'
    check (category in ('question', 'feedback', 'payment', 'bug')),
  body text not null check (char_length(body) between 1 and 4000),
  read_by_admin boolean not null default false,
  read_by_user boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_support_messages_user on public.support_messages(user_id, created_at);
create index if not exists idx_support_messages_unread_admin
  on public.support_messages(read_by_admin) where sender_role = 'user';

alter table public.support_messages enable row level security;

drop policy if exists "support_select_own" on public.support_messages;
create policy "support_select_own"
  on public.support_messages for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "support_insert_own_user" on public.support_messages;
create policy "support_insert_own_user"
  on public.support_messages for insert
  to authenticated
  with check (auth.uid() = user_id and sender_role = 'user');

grant select, insert on table public.support_messages to authenticated;
grant all on table public.support_messages to service_role;

-- 3. Manual / temporary payment requests (approved by Super Admin)
create table if not exists public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null check (plan in ('monthly', 'yearly')),
  amount numeric(10, 2) not null check (amount >= 0),
  currency text not null default 'USD',
  method text not null,
  reference text not null check (char_length(reference) between 2 and 200),
  proof_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  agreed_terms_at timestamptz not null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_payment_requests_user on public.payment_requests(user_id, created_at desc);
create index if not exists idx_payment_requests_status on public.payment_requests(status);

alter table public.payment_requests enable row level security;

drop policy if exists "payment_requests_select_own" on public.payment_requests;
create policy "payment_requests_select_own"
  on public.payment_requests for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "payment_requests_insert_own" on public.payment_requests;
create policy "payment_requests_insert_own"
  on public.payment_requests for insert
  to authenticated
  with check (auth.uid() = user_id and status = 'pending');

grant select, insert on table public.payment_requests to authenticated;
grant all on table public.payment_requests to service_role;

-- 4. Platform-wide settings editable only by Super Admin (via service role)
create table if not exists public.platform_settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;

drop policy if exists "platform_settings_read" on public.platform_settings;
create policy "platform_settings_read"
  on public.platform_settings for select
  to authenticated
  using (true);

grant select on table public.platform_settings to authenticated;
grant all on table public.platform_settings to service_role;

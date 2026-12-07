-- 005: User Day Statuses (Day Off, Holiday, Half Day, PTO / Leave) for Monthly Attendance Calendar

create table if not exists public.day_statuses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  day_date date not null,
  status text not null check (status in ('day_off', 'holiday', 'half_day', 'pto')),
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, day_date)
);

create index if not exists idx_day_statuses_user_date on public.day_statuses(user_id, day_date);

alter table public.day_statuses enable row level security;

drop policy if exists "day_statuses_all_own" on public.day_statuses;
create policy "day_statuses_all_own"
  on public.day_statuses for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on table public.day_statuses to authenticated;
grant all on table public.day_statuses to service_role;

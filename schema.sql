-- Supabase SQL Editor-এ সম্পূর্ণ স্ক্রিপ্টটি চালান।
create extension if not exists pgcrypto;

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  monthly_amount numeric(12,2) not null default 1000 check (monthly_amount >= 0),
  role text not null default 'member' check (role in ('admin','member')),
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  period text not null,
  paid_at timestamptz not null default now(),
  note text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

-- RLS policy-তে members টেবিলকে নিজের policy থেকে query করে recursion এড়াতে helper।
create or replace function public.is_somiti_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.members
    where user_id = auth.uid() and role = 'admin'
  );
$$;

alter table public.members enable row level security;
alter table public.payments enable row level security;

create policy "members read self or admin" on public.members
for select to authenticated
using (user_id = auth.uid() or public.is_somiti_admin());

create policy "admin insert members" on public.members
for insert to authenticated
with check (public.is_somiti_admin());

create policy "admin update members" on public.members
for update to authenticated
using (public.is_somiti_admin())
with check (public.is_somiti_admin());

create policy "admin delete members" on public.members
for delete to authenticated
using (public.is_somiti_admin());

create policy "payments read own or admin" on public.payments
for select to authenticated
using (
  public.is_somiti_admin()
  or exists(select 1 from public.members m where m.id=member_id and m.user_id=auth.uid())
);

create policy "admin insert payments" on public.payments
for insert to authenticated
with check (public.is_somiti_admin() and created_by=auth.uid());

create policy "admin update payments" on public.payments
for update to authenticated
using (public.is_somiti_admin())
with check (public.is_somiti_admin());

create policy "admin delete payments" on public.payments
for delete to authenticated
using (public.is_somiti_admin());

-- প্রথম অ্যাডমিন তৈরি করার নির্দেশ README.md-তে আছে।

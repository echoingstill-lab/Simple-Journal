-- Run once in a new Supabase project. No anonymous access.
begin;
create table public.journals (
  owner uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0),
  content jsonb not null check (jsonb_typeof(content -> 'entries') is not distinct from 'object'),
  updated_at timestamptz not null default now()
);
alter table public.journals enable row level security;
revoke all on public.journals from public, anon, authenticated;
grant select, insert, update on public.journals to authenticated;
create policy own_journal on public.journals for all to authenticated
  using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
commit;

begin;
create table public.journal_usernames (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$')
);
alter table public.journal_usernames enable row level security;
revoke all on public.journal_usernames from public, anon, authenticated;
grant select, insert (username) on public.journal_usernames to authenticated;
grant select on public.journal_usernames to service_role;
create policy own_username on public.journal_usernames for select to authenticated using (owner = (select auth.uid()));
create policy claim_username on public.journal_usernames for insert to authenticated with check (owner = (select auth.uid()));
commit;

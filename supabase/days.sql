begin;
create table public.journal_state (
  owner uuid primary key references auth.users(id) on delete cascade,
  rev bigint not null, labels jsonb
);
create table public.journal_entries (
  owner uuid references public.journal_state(owner) on delete cascade,
  day date, rev bigint not null, entry jsonb, updated_at timestamptz default now(),
  primary key(owner, day)
);
create index journal_changes on public.journal_entries(owner,rev);
alter table public.journal_state enable row level security;
alter table public.journal_entries enable row level security;
revoke all on public.journal_state, public.journal_entries from public,anon,authenticated;

-- Serialize the first migration with any outstanding legacy saves.
create function public.guard_old_journal() returns trigger language plpgsql
security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner::text,0));
  if exists(select from public.journal_state where owner=new.owner) then
    raise exception 'Refresh Simple Journal to save';
  end if;
  return new;
end $$;
revoke all on function public.guard_old_journal() from public,anon,authenticated;
create trigger guard_old before insert or update on public.journals
for each row execute function public.guard_old_journal();

create function public.sync_days(account uuid, since_rev bigint, changes jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r bigint;
  meds jsonb;
  old_doc jsonb;
begin
  if auth.uid() is null or account is distinct from auth.uid() then raise exception 'Invalid account'; end if;
  perform pg_advisory_xact_lock(hashtextextended(account::text,0));
  select rev,labels into r,meds from public.journal_state where owner=account;
  if not found then
    select revision,content into r,old_doc from public.journals where owner=account;
    r := coalesce(r,0);
    meds := old_doc->'defaultMedLabels';
    insert into public.journal_state values(account,r,meds);
    insert into public.journal_entries(owner,day,rev,entry)
      select account,key::date,r,value from jsonb_each(old_doc->'entries');
  end if;
  if since_rev is null or since_rev<0 or since_rev>r then raise exception 'Invalid revision'; end if;
  if changes is not null then
    if since_rev<>r then return jsonb_build_object('retry',true); end if;
    if jsonb_typeof(changes->'entries') is distinct from 'object' then raise exception 'Invalid patch'; end if;
    if exists(select from jsonb_each(changes->'entries') where key<>to_char(key::date,'YYYY-MM-DD')
      or (value<>'null'::jsonb and (value->>'dateKey') is distinct from key)) then raise exception 'Invalid day'; end if;
    r := r+1;
    update public.journal_state set rev=r,labels=coalesce(changes->'labels',meds) where owner=account;
    insert into public.journal_entries(owner,day,rev,entry)
      select account,key::date,r,nullif(value,'null'::jsonb) from jsonb_each(changes->'entries')
      on conflict(owner,day) do update set rev=excluded.rev,entry=excluded.entry,updated_at=now();
    return jsonb_build_object('revision',r);
  end if;
  return jsonb_build_object('revision',r,'labels',meds,'entries',
    coalesce((select jsonb_object_agg(to_char(day,'YYYY-MM-DD'),entry)
      from public.journal_entries where owner=account and rev>since_rev),'{}'::jsonb));
end $$;
revoke all on function public.sync_days(uuid,bigint,jsonb) from public,anon;
grant execute on function public.sync_days(uuid,bigint,jsonb) to authenticated;
commit;

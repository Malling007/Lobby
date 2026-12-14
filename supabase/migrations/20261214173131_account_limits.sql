-- Only the account endpoint can increment these temporary counters.
create table public.account_limits (
  bucket text primary key,
  since timestamptz not null default now(),
  attempts integer not null default 1
);
alter table public.account_limits enable row level security;
revoke all on public.account_limits from public, anon, authenticated;
grant select,insert,update,delete on public.account_limits to service_role;
create function public.allow_account_attempt(key_hash text, registering boolean)
returns boolean language plpgsql set search_path = '' as $$
declare n integer;
begin
  delete from public.account_limits where since < now() - interval '15 minutes';
  insert into public.account_limits as limits (bucket)
  values (case when registering then 'create:' else 'login:' end || key_hash)
  on conflict (bucket) do update set attempts=limits.attempts+1
  returning attempts into n;
  return n <= case when registering then 8 else 30 end;
end $$;
revoke execute on function public.allow_account_attempt(text,boolean) from public, anon, authenticated;
grant execute on function public.allow_account_attempt(text,boolean) to service_role;

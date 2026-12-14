-- Only the database owner can provision access. The service may toggle it.
create table public.developer_access (
  user_id uuid primary key references public.profiles on delete cascade,
  enabled boolean not null default false,
  generation uuid not null default gen_random_uuid(),
  changed_at timestamptz not null default '-infinity'
);
create unique index single_developer on public.developer_access ((true));
alter table public.developer_access enable row level security;
revoke all on public.developer_access from public, anon, authenticated, service_role;
grant select, update(enabled) on public.developer_access to service_role;

-- Digest of the verified owner's canonical Auth UUID. No name or email lookup.
insert into public.developer_access(user_id)
select id from public.profiles
where encode(sha256(convert_to(id::text,'UTF8')), 'hex') =
  'c0285d9b79b1fe98d29b9ac7d9f1e89ca0876866cc96218f07eaf4651bc6fd2c';

create table public.developer_saves (
  user_id uuid references public.developer_access on delete cascade,
  game_id text references public.games on delete cascade,
  revision uuid not null default gen_random_uuid(),
  fresh boolean not null default false,
  data jsonb check(octet_length(data::text)<=131072),
  primary key(user_id,game_id)
);
create index developer_saves_game on public.developer_saves(game_id);
alter table public.developer_saves enable row level security;
revoke all on public.developer_saves from public, anon, authenticated, service_role;
grant select,insert,update on public.developer_saves to service_role;

create function public.rotate_developer_mode() returns trigger
language plpgsql set search_path='' as $$
begin
  new.generation := gen_random_uuid();
  new.changed_at := clock_timestamp();
  return new;
end $$;
create trigger rotate_mode before update of enabled on public.developer_access
for each row when (new.enabled <> old.enabled) execute function public.rotate_developer_mode();

-- Serialize mode switches against writes, including tick and record_score.
-- A session opened before a switch can never be reused after switching back.
create function public.require_normal_play() returns trigger
language plpgsql set search_path='' as $$
declare access public.developer_access;
begin
  if new.user_id is null then return new; end if;
  select * into access from public.developer_access where user_id=new.user_id for share;
  if access.enabled then raise exception 'Normal play disabled'; end if;
  if tg_table_name='play_sessions' then
    if new.started < access.changed_at then raise exception 'Expired play session'; end if;
  end if;
  return new;
end $$;
create trigger normal_sessions before insert or update on public.play_sessions
for each row execute function public.require_normal_play();
create trigger normal_progress before insert or update on public.game_saves
for each row execute function public.require_normal_play();
create trigger normal_history before insert or update on public.guest_history
for each row execute function public.require_normal_play();
create trigger normal_scores before insert or update on public.high_scores
for each row execute function public.require_normal_play();

-- A reset is a versioned empty save. Older tabs cannot recreate deleted progress.
create function public.write_developer_save(uid uuid, game text, generation_id uuid,
  expected_revision uuid, payload jsonb, new_player boolean)
returns uuid language plpgsql set search_path='' as $$
declare next_revision uuid;
begin
  perform 1 from public.developer_access
    where user_id=uid and enabled and generation=generation_id for share;
  if not found then return null; end if;
  if expected_revision is null then
    insert into public.developer_saves(user_id,game_id,data,fresh)
      values(uid,game,payload,new_player) on conflict do nothing returning revision into next_revision;
  else
    update public.developer_saves set data=payload,fresh=new_player,revision=gen_random_uuid()
      where user_id=uid and game_id=game and revision=expected_revision returning revision into next_revision;
  end if;
  return next_revision;
end $$;
revoke execute on function public.rotate_developer_mode(), public.require_normal_play(),
  public.write_developer_save(uuid,text,uuid,uuid,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.write_developer_save(uuid,text,uuid,uuid,jsonb,boolean) to service_role;

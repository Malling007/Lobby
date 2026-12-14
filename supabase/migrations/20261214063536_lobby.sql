create table public.profiles(
 id uuid primary key references auth.users on delete cascade,
 username text not null check(username ~ '^[A-Za-z0-9_]{3,20}$'),
 avatar text not null, bio text not null default '' check(length(bio)<=180),
 visible boolean not null default false, created_at timestamptz not null default now()
);
create unique index profile_handle on public.profiles(lower(username));
create table public.admin_roles(user_id uuid primary key references auth.users on delete cascade);
create table public.games(
 id text primary key check(id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 config jsonb not null, status text not null check(status in ('draft','published','soon')),
 check(config->>'slug'=id)
);
create table public.categories(name text primary key);
insert into public.categories values ('Arcade'),('Racing'),('Puzzle'),('Strategy'),('Action'),('Sports'),('Casual'),('Multiplayer');
create table public.game_categories(game_id text references public.games on delete cascade,category text references public.categories,primary key(game_id,category));
create index category_games on public.game_categories(category);
create table public.featured_games(game_id text primary key references public.games on delete cascade,position int not null check(position>0));
create table public.game_versions(game_id text references public.games on delete cascade,version text,config jsonb not null,created_at timestamptz default now(),primary key(game_id,version));
create table public.patch_notes(game_id text references public.games on delete cascade,version text,notes text not null,created_at timestamptz default now(),primary key(game_id,version),foreign key(game_id,version) references public.game_versions on delete cascade);
create table public.favorites(user_id uuid references public.profiles on delete cascade,game_id text references public.games on delete cascade,primary key(user_id,game_id));
create table public.play_sessions(
 id uuid primary key default gen_random_uuid(),game_id text not null references public.games on delete cascade,
 user_id uuid references public.profiles on delete set null, visitor uuid not null,device text not null,
 started timestamptz not null default now(),last_seen timestamptz not null default now(),
 seconds real not null default 0 check(seconds>=0), active boolean not null default true,
 ended boolean not null default false,submitted boolean not null default false
);
create index sessions_game on public.play_sessions(game_id,started desc);
create index sessions_user on public.play_sessions(user_id,game_id);
create index sessions_visitor on public.play_sessions(visitor,started desc);
create table public.high_scores(user_id uuid references public.profiles on delete cascade,game_id text references public.games on delete cascade,score bigint not null check(score>=0),achieved timestamptz default now(),primary key(user_id,game_id));
create index board on public.high_scores(game_id,score);
create table public.game_saves(user_id uuid references public.profiles on delete cascade,game_id text references public.games on delete cascade,data jsonb check(octet_length(data::text)<=131072),primary key(user_id,game_id));
create table public.guest_history(user_id uuid references public.profiles on delete cascade,game_id text references public.games on delete cascade,seconds int not null,plays int not null,last_played timestamptz,best bigint,primary key(user_id,game_id));
create index fav_game on public.favorites(game_id);
create index save_game on public.game_saves(game_id);
create index import_game on public.guest_history(game_id);
-- The API authenticates every write. Direct clients have no write grants.
do $$
declare t text;
begin
 foreach t in array array['profiles','admin_roles','games','categories','game_categories','featured_games','game_versions','patch_notes','favorites','play_sessions','high_scores','game_saves','guest_history'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to service_role',t);
 end loop;
 foreach t in array array['favorites','game_saves','guest_history','high_scores','play_sessions'] loop
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy own_read on public.%I for select to authenticated using (user_id=(select auth.uid()))',t);
 end loop;
end $$;
grant select on public.profiles to authenticated;
create policy profile_read on public.profiles for select to authenticated using (visible or id=(select auth.uid()));

create function public.store_game(doc jsonb) returns void language plpgsql set search_path='' as $$
declare slug text:=doc->>'slug'; ver text:=doc->>'version';
begin
 if exists(select 1 from public.game_versions where game_id=slug and version=ver and coalesce(config->>'bundle','')<>coalesce(doc->>'bundle','')) then
 raise exception 'Choose a new version for new files'; end if;
 insert into public.games values (slug,doc,doc->>'status') on conflict(id) do update set config=excluded.config,status=excluded.status;
 delete from public.game_categories where game_id=slug;
 insert into public.game_categories select slug,jsonb_array_elements_text(doc->'categories');
 delete from public.featured_games where game_id=slug;
 if (doc->>'featured')::int>0 then insert into public.featured_games values(slug,(doc->>'featured')::int); end if;
 insert into public.game_versions(game_id,version,config) values(slug,ver,doc) on conflict(game_id,version) do update set config=excluded.config;
 insert into public.patch_notes(game_id,version,notes) values(slug,ver,coalesce(doc->>'notes','')) on conflict(game_id,version) do update set notes=excluded.notes;
end $$;
create function public.tick(sid uuid,uid uuid,playing boolean,finish boolean) returns void language sql set search_path='' as $$
 update public.play_sessions set seconds=seconds+case when active then least(18,extract(epoch from now()-last_seen)) else 0 end,
 last_seen=now(),active=playing and not finish,ended=finish
 where id=sid and user_id is not distinct from uid and not ended and started>now()-interval '6 hours'
$$;
create function public.record_score(sid uuid,uid uuid,n bigint) returns bigint language plpgsql set search_path='' as $$
declare s public.play_sessions; cfg jsonb; duration real; best bigint;
begin
 select * into s from public.play_sessions where id=sid and user_id=uid and not submitted and last_seen>now()-interval '30 seconds' and started>now()-interval '6 hours' for update;
 if not found or uid is null then raise exception 'Invalid session'; end if;
 select config into cfg from public.games where id=s.game_id and status='published';
 duration:=s.seconds+case when s.active then least(18,extract(epoch from now()-s.last_seen)) else 0 end;
 if cfg is null or cfg->>'score'='none' or n<0 or duration<0.2 or
 (cfg->>'score'='high' and n>ceil((duration+0.6)*(cfg->>'rate')::numeric)) or
 (cfg->>'score'='low' and (n<100 or n>(duration+1)*1000 or n<(duration-3)*1000))
 then raise exception 'Invalid score'; end if;
 update public.play_sessions set submitted=true where id=sid;
 insert into public.high_scores as h(user_id,game_id,score) values(uid,s.game_id,n)
 on conflict(user_id,game_id) do update set score=n,achieved=now()
 where case when cfg->>'score'='low' then h.score>n else h.score<n end;
 select score into best from public.high_scores where user_id=uid and game_id=s.game_id;
 return best;
end $$;
create view public.ranking with (security_invoker=true) as
 select h.game_id,p.username,p.avatar,p.id,h.score,row_number() over(partition by h.game_id order by case when g.config->>'score'='low' then h.score else -h.score end,h.achieved,p.id) as rank
 from public.high_scores h join public.profiles p on p.id=h.user_id join public.games g on g.id=h.game_id;
create view public.history with (security_invoker=true) as
 select user_id,game_id,sum(seconds) as seconds,count(*) as plays,max(started) as last_played from public.play_sessions where user_id is not null group by user_id,game_id;
create view public.popularity with (security_invoker=true) as
 select game_id,count(*) as plays,sum(seconds) as seconds from public.play_sessions group by game_id;
create view public.overview with (security_invoker=true) as
 select (select count(*) from public.profiles) as users,count(*) as plays,coalesce(sum(seconds),0) as seconds,count(distinct coalesce(user_id,visitor)) as players,
 count(distinct coalesce(user_id,visitor)) filter(where started>now()-interval '7 days') as active,
 (select count(*) from (select 1 from public.play_sessions group by coalesce(user_id,visitor) having count(distinct started::date)>1) q) as returning_players,
 count(*) filter(where device='touch') as touch_plays from public.play_sessions;
revoke all on public.history,public.popularity,public.overview,public.ranking from anon,authenticated;
grant select on public.history,public.popularity,public.overview,public.ranking to service_role;
revoke execute on function public.store_game(jsonb),public.tick(uuid,uuid,boolean,boolean),public.record_score(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.store_game(jsonb),public.tick(uuid,uuid,boolean,boolean),public.record_score(uuid,uuid,bigint) to service_role;
insert into storage.buckets(id,name,public,file_size_limit) values
 ('avatars','avatars',true,3000000),('artwork','artwork',true,50000000),('staging','staging',false,50000000),('bundles','bundles',false,50000000)
 on conflict(id) do nothing;

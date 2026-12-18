-- PomoTrack 0003: XP & achievements, usernames & public profiles, friends, study rooms, account deletion

-- ============ profiles: username, xp, public flag, invite code ============
create or replace function public.gen_username(p_name text, p_id uuid)
returns text language sql immutable as $$
  select left(coalesce(nullif(lower(regexp_replace(coalesce(p_name, ''), '[^a-zA-Z0-9]', '', 'g')), ''), 'user'), 14)
         || '_' || substr(md5(p_id::text), 1, 4);
$$;

alter table public.profiles
  add column if not exists username text,
  add column if not exists xp int not null default 0,
  add column if not exists public_profile boolean not null default false,
  add column if not exists invite_code text default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));

update public.profiles set username = public.gen_username(name, id) where username is null;
update public.profiles set invite_code = upper(substr(md5(random()::text || id::text), 1, 8)) where invite_code is null;

alter table public.profiles
  alter column username set not null,
  alter column invite_code set not null,
  add constraint profiles_username_key unique (username),
  add constraint profiles_invite_code_key unique (invite_code),
  add constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$');

-- xp and invite_code are server-managed: block direct client updates of them
create or replace function public.protect_profile_columns()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.xp := old.xp;
    new.invite_code := old.invite_code;
  end if;
  return new;
end $$;
drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns before update on public.profiles
  for each row execute function public.protect_profile_columns();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  v_name := coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1));
  insert into public.profiles (id, name, avatar_url, username)
  values (new.id, v_name, new.raw_user_meta_data->>'avatar_url', public.gen_username(v_name, new.id));
  insert into public.settings (user_id) values (new.id);
  insert into public.subjects (user_id, name, color) values (new.id, 'General', '#f43f5e');
  return new;
end $$;

create or replace function public.regenerate_invite_code()
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  v := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  update profiles set invite_code = v where id = auth.uid();
  return v;
end $$;

-- ============ achievements ============
create table if not exists public.achievements (
  code text primary key,
  name text not null,
  description text not null,
  icon text not null,
  xp int not null default 0,
  sort int not null default 0
);
alter table public.achievements enable row level security;
drop policy if exists "achievements readable" on public.achievements;
create policy "achievements readable" on public.achievements for select using (true);

insert into public.achievements (code, name, description, icon, xp, sort) values
  ('first_pomo',      'First Tomato',     'Complete your first focus session',                 '🍅', 10,  1),
  ('pomos_10',        'Getting Going',    'Complete 10 focus sessions',                        '🔟', 25,  2),
  ('pomos_100',       'Centurion',        'Complete 100 focus sessions',                       '💯', 100, 3),
  ('pomos_500',       'Tomato Farmer',    'Complete 500 focus sessions',                       '🌾', 300, 4),
  ('hours_10',        'Ten Hours',        'Reach 10 hours of total focus',                     '⏱️', 50,  5),
  ('hours_100',       'Hundred Hours',    'Reach 100 hours of total focus',                    '🏆', 250, 6),
  ('hours_500',       'Master of Focus',  'Reach 500 hours of total focus',                    '👑', 600, 7),
  ('streak_3',        'On a Roll',        'Focus 3 days in a row',                             '🔥', 20,  8),
  ('streak_7',        'Week Warrior',     'Focus 7 days in a row',                             '⚡', 50,  9),
  ('streak_30',       'Unstoppable',      'Focus 30 days in a row',                            '☄️', 200, 10),
  ('early_bird',      'Early Bird',       'Start a focus session before 7 AM',                 '🌅', 30,  11),
  ('night_owl',       'Night Owl',        'Finish a focus session between 11 PM and 4 AM',     '🦉', 30,  12),
  ('deep_focus',      'Deep Diver',       'Complete a single focus session of 50+ minutes',    '🧠', 30,  13),
  ('marathon',        'Marathoner',       'Focus 4+ hours in a single day',                    '🏃', 80,  14),
  ('goal_crusher',    'Goal Crusher',     'Hit your daily pomodoro goal',                      '🎯', 25,  15),
  ('weekend_warrior', 'Weekend Warrior',  'Focus on both Saturday and Sunday of a weekend',    '📚', 40,  16),
  ('social',          'Study Buddy',      'Add your first friend',                             '🤝', 20,  17),
  ('team_player',     'Team Player',      'Complete a focus session in a study room',          '👥', 30,  18)
on conflict (code) do update set name = excluded.name, description = excluded.description, icon = excluded.icon, xp = excluded.xp, sort = excluded.sort;

create table if not exists public.user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null references public.achievements(code) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, code)
);
alter table public.user_achievements enable row level security;
drop policy if exists "own achievements" on public.user_achievements;
create policy "own achievements" on public.user_achievements for select using (user_id = auth.uid());

create or replace function public.grant_achievement(p_user uuid, p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare v_xp int;
begin
  insert into user_achievements (user_id, code) values (p_user, p_code) on conflict do nothing;
  if found then
    select xp into v_xp from achievements where code = p_code;
    update profiles set xp = xp + coalesce(v_xp, 0) where id = p_user;
  end if;
end $$;
revoke all on function public.grant_achievement(uuid, text) from public, anon, authenticated;

-- ============ study rooms ============
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  name text not null check (char_length(name) between 1 and 60),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  focus_min int not null default 25 check (focus_min between 1 and 180),
  short_min int not null default 5 check (short_min between 1 and 60),
  long_min int not null default 15 check (long_min between 1 and 90),
  long_every int not null default 4 check (long_every between 2 and 12),
  mode text not null default 'focus' check (mode in ('focus','short','long')),
  status text not null default 'idle' check (status in ('idle','running','paused')),
  ends_at timestamptz,
  remaining_ms int not null default 1500000,
  cycle int not null default 0,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index if not exists room_members_user_idx on public.room_members (user_id);

alter table public.sessions add column if not exists room_id uuid references public.rooms(id) on delete set null;

create or replace function public.is_room_member(p_room uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_members where room_id = p_room and user_id = auth.uid());
$$;

alter table public.rooms enable row level security;
alter table public.room_members enable row level security;

drop policy if exists "rooms select" on public.rooms;
drop policy if exists "rooms insert" on public.rooms;
drop policy if exists "rooms update" on public.rooms;
drop policy if exists "rooms delete" on public.rooms;
create policy "rooms select" on public.rooms for select using (owner_id = auth.uid() or public.is_room_member(id));
create policy "rooms insert" on public.rooms for insert with check (owner_id = auth.uid());
create policy "rooms update" on public.rooms for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "rooms delete" on public.rooms for delete using (owner_id = auth.uid());

drop policy if exists "members select" on public.room_members;
drop policy if exists "members leave" on public.room_members;
create policy "members select" on public.room_members for select using (public.is_room_member(room_id));
create policy "members leave" on public.room_members for delete using (user_id = auth.uid());

create or replace function public.add_room_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into room_members (room_id, user_id) values (new.id, new.owner_id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists add_room_owner on public.rooms;
create trigger add_room_owner after insert on public.rooms for each row execute function public.add_room_owner();

create or replace function public.join_room(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_code text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id, code into v_id, v_code from rooms where code = upper(trim(p_code));
  if v_id is null then raise exception 'Room not found'; end if;
  if (select count(*) from room_members where room_id = v_id) >= 30 then raise exception 'Room is full'; end if;
  insert into room_members (room_id, user_id) values (v_id, auth.uid()) on conflict do nothing;
  return v_code;
end $$;

-- Advance a running room whose phase has ended. Any member may call; idempotent via p_expected_end.
create or replace function public.room_advance(p_room uuid, p_expected_end timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare r rooms%rowtype; v_next text; v_cycle int; v_ms int;
begin
  if not public.is_room_member(p_room) then raise exception 'not a member'; end if;
  select * into r from rooms where id = p_room for update;
  if r.status <> 'running' or r.ends_at is null or r.ends_at <> p_expected_end or r.ends_at > now() + interval '2 seconds' then
    return;
  end if;
  v_cycle := r.cycle;
  if r.mode = 'focus' then
    v_cycle := v_cycle + 1;
    if v_cycle >= r.long_every then v_next := 'long'; v_cycle := 0; else v_next := 'short'; end if;
  else
    v_next := 'focus';
  end if;
  v_ms := (case v_next when 'focus' then r.focus_min when 'short' then r.short_min else r.long_min end) * 60000;
  -- keep phases back-to-back so everyone stays in sync; if very stale, restart from now
  update rooms set mode = v_next, cycle = v_cycle, remaining_ms = v_ms, status = 'running',
    ends_at = greatest(r.ends_at, now() - interval '1 minute') + make_interval(secs => v_ms / 1000.0),
    updated_at = now()
  where id = p_room;
end $$;

do $$ begin
  alter publication supabase_realtime add table public.rooms;
exception when duplicate_object then null; when undefined_object then null; end $$;

-- ============ friends ============
create table if not exists public.friendships (
  user_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
alter table public.friendships enable row level security;
drop policy if exists "own friendships" on public.friendships;
create policy "own friendships" on public.friendships for select using (user_id = auth.uid());

create or replace function public.add_friend(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare v_friend uuid; v_name text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id, coalesce(name, username) into v_friend, v_name from profiles where invite_code = upper(trim(p_code));
  if v_friend is null then raise exception 'No one has that invite code'; end if;
  if v_friend = auth.uid() then raise exception 'That is your own code'; end if;
  insert into friendships (user_id, friend_id) values (auth.uid(), v_friend), (v_friend, auth.uid()) on conflict do nothing;
  perform grant_achievement(auth.uid(), 'social');
  perform grant_achievement(v_friend, 'social');
  return v_name;
end $$;

create or replace function public.remove_friend(p_friend uuid)
returns void language sql security definer set search_path = public as $$
  delete from friendships
  where (user_id = auth.uid() and friend_id = p_friend) or (user_id = p_friend and friend_id = auth.uid());
$$;

create or replace function public.my_friends()
returns table (user_id uuid, name text, username text, avatar_url text, xp int, public_profile boolean, week_sec bigint, since timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(nullif(p.name, ''), p.username), p.username, p.avatar_url, p.xp, p.public_profile,
         coalesce((select sum(s.actual_sec) from sessions s
                   where s.user_id = p.id and s.type = 'focus' and s.started_at >= date_trunc('week', now())), 0)::bigint,
         f.created_at
  from friendships f join profiles p on p.id = f.friend_id
  where f.user_id = auth.uid()
  order by 7 desc;
$$;

-- ============ XP + achievement awarding on each saved session ============
create or replace function public.award_for_session()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_tz text; v_goal int; v_d date; v_hour_start int; v_hour_end int;
  v_total_pomos int; v_total_sec bigint; v_day_sec bigint; v_day_pomos int; v_streak int; v_dow int;
begin
  if new.type <> 'focus' then return new; end if;
  select coalesce(timezone, 'UTC'), daily_goal into v_tz, v_goal from profiles where id = new.user_id;

  -- 1 XP per focus minute (partial sessions count too)
  update profiles set xp = xp + greatest(0, new.actual_sec / 60) where id = new.user_id;
  if not new.completed then return new; end if;

  v_d := (new.started_at at time zone v_tz)::date;
  v_hour_start := extract(hour from new.started_at at time zone v_tz);
  v_hour_end := extract(hour from new.ended_at at time zone v_tz);

  select count(*) filter (where completed), coalesce(sum(actual_sec), 0)
    into v_total_pomos, v_total_sec
  from sessions where user_id = new.user_id and type = 'focus';

  select coalesce(sum(actual_sec), 0), count(*) filter (where completed)
    into v_day_sec, v_day_pomos
  from sessions where user_id = new.user_id and type = 'focus' and (started_at at time zone v_tz)::date = v_d;

  with days as (
    select distinct (started_at at time zone v_tz)::date as dd
    from sessions where user_id = new.user_id and type = 'focus' and completed
  ), g as (
    select dd, dd - (row_number() over (order by dd))::int as grp from days
  )
  select count(*) into v_streak from g where grp = (select grp from g where dd = v_d);

  perform grant_achievement(new.user_id, 'first_pomo');
  if v_total_pomos >= 10 then perform grant_achievement(new.user_id, 'pomos_10'); end if;
  if v_total_pomos >= 100 then perform grant_achievement(new.user_id, 'pomos_100'); end if;
  if v_total_pomos >= 500 then perform grant_achievement(new.user_id, 'pomos_500'); end if;
  if v_total_sec >= 10 * 3600 then perform grant_achievement(new.user_id, 'hours_10'); end if;
  if v_total_sec >= 100 * 3600 then perform grant_achievement(new.user_id, 'hours_100'); end if;
  if v_total_sec >= 500 * 3600 then perform grant_achievement(new.user_id, 'hours_500'); end if;
  if v_streak >= 3 then perform grant_achievement(new.user_id, 'streak_3'); end if;
  if v_streak >= 7 then perform grant_achievement(new.user_id, 'streak_7'); end if;
  if v_streak >= 30 then perform grant_achievement(new.user_id, 'streak_30'); end if;
  if v_hour_start < 7 and v_hour_start >= 4 then perform grant_achievement(new.user_id, 'early_bird'); end if;
  if v_hour_end >= 23 or v_hour_end < 4 then perform grant_achievement(new.user_id, 'night_owl'); end if;
  if new.actual_sec >= 50 * 60 then perform grant_achievement(new.user_id, 'deep_focus'); end if;
  if v_day_sec >= 4 * 3600 then perform grant_achievement(new.user_id, 'marathon'); end if;
  if v_day_pomos >= coalesce(v_goal, 8) then perform grant_achievement(new.user_id, 'goal_crusher'); end if;
  if new.room_id is not null then perform grant_achievement(new.user_id, 'team_player'); end if;

  v_dow := extract(dow from v_d);
  if v_dow in (0, 6) and exists (
    select 1 from sessions where user_id = new.user_id and type = 'focus' and completed
      and (started_at at time zone v_tz)::date = case when v_dow = 6 then v_d + 1 else v_d - 1 end
  ) then perform grant_achievement(new.user_id, 'weekend_warrior'); end if;

  return new;
end $$;

drop trigger if exists on_session_award on public.sessions;
create trigger on_session_award after insert on public.sessions
  for each row execute function public.award_for_session();

-- ============ public profile ============
create or replace function public.public_profile(p_username text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'name', coalesce(nullif(p.name, ''), p.username),
    'username', p.username,
    'avatar_url', p.avatar_url,
    'xp', p.xp,
    'joined', p.created_at,
    'is_me', p.id = auth.uid(),
    'is_public', p.public_profile,
    'total_sec', (select coalesce(sum(actual_sec), 0) from sessions where user_id = p.id and type = 'focus'),
    'total_pomos', (select count(*) from sessions where user_id = p.id and type = 'focus' and completed),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'pomos', pomos, 'sec', sec) order by day), '[]'::jsonb)
             from (select (started_at at time zone p.timezone)::date as day,
                          count(*) filter (where completed) as pomos, sum(actual_sec) as sec
                   from sessions where user_id = p.id and type = 'focus' and started_at > now() - interval '371 days'
                   group by 1) x),
    'badges', (select coalesce(jsonb_agg(jsonb_build_object('code', a.code, 'name', a.name, 'icon', a.icon,
                                 'description', a.description, 'earned_at', ua.earned_at) order by a.sort), '[]'::jsonb)
               from user_achievements ua join achievements a on a.code = ua.code where ua.user_id = p.id)
  )
  from profiles p
  where p.username = lower(p_username) and (p.public_profile or p.id = auth.uid());
$$;

-- ============ leaderboard v2: xp/username + friends scope ============
drop function if exists public.leaderboard(text, int);
create or replace function public.leaderboard(p_period text default 'week', p_scope text default 'global', p_limit int default 50)
returns table (rank bigint, user_id uuid, name text, username text, avatar_url text, xp int, public_profile boolean,
               focus_sec bigint, pomos bigint, is_me boolean)
language sql stable security definer set search_path = public as $$
  with bounds as (
    select date_trunc(case when p_period in ('week','month','year') then p_period else 'week' end, now()) as since
  ),
  pool as (
    select p.* from profiles p
    where case when p_scope = 'friends'
      then p.id = auth.uid() or p.id in (select friend_id from friendships where user_id = auth.uid())
      else p.show_on_leaderboard or p.id = auth.uid() end
  ),
  totals as (
    select s.user_id, sum(s.actual_sec)::bigint as focus_sec, count(*) filter (where s.completed)::bigint as pomos
    from sessions s, bounds b
    where s.type = 'focus' and s.started_at >= b.since and s.user_id in (select id from pool)
    group by s.user_id
  ),
  ranked as (
    select rank() over (order by t.focus_sec desc) as rank, p.id, coalesce(nullif(p.name, ''), p.username),
           p.username, p.avatar_url, p.xp, p.public_profile, t.focus_sec, t.pomos, p.id = auth.uid() as is_me
    from totals t join pool p on p.id = t.user_id
  )
  select * from ranked
  where auth.uid() is not null and (rank <= least(greatest(p_limit, 1), 100) or is_me)
  order by rank, 3;
$$;

-- ============ account deletion ============
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ============ grants ============
revoke all on function public.regenerate_invite_code() from public, anon;
revoke all on function public.join_room(text) from public, anon;
revoke all on function public.room_advance(uuid, timestamptz) from public, anon;
revoke all on function public.add_friend(text) from public, anon;
revoke all on function public.remove_friend(uuid) from public, anon;
revoke all on function public.my_friends() from public, anon;
revoke all on function public.leaderboard(text, text, int) from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.regenerate_invite_code(), public.join_room(text), public.room_advance(uuid, timestamptz),
  public.add_friend(text), public.remove_friend(uuid), public.my_friends(), public.leaderboard(text, text, int),
  public.delete_my_account() to authenticated;
grant execute on function public.public_profile(text) to anon, authenticated;

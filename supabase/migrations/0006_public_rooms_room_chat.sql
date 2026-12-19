-- 0006: admins, always-live public rooms, room group chat.

-- ============ admins ============
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security; -- no policies: only security-definer functions read it

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to authenticated;

insert into public.admins (user_id)
select id from auth.users where lower(email) = 'vishvjeetprajapati138@gmail.com'
on conflict do nothing;

-- ============ public rooms ============
-- Public rooms are always running: the phase is computed client-side from `anchor_at` and the durations,
-- so no one needs to host them and they cost no writes.
alter table public.rooms add column if not exists is_public boolean not null default false;
alter table public.rooms add column if not exists description text check (description is null or char_length(description) <= 200);
alter table public.rooms add column if not exists emoji text check (emoji is null or char_length(emoji) <= 8);
alter table public.rooms add column if not exists anchor_at timestamptz not null default now();

drop policy if exists "rooms select" on public.rooms;
drop policy if exists "rooms insert" on public.rooms;
drop policy if exists "rooms update" on public.rooms;
drop policy if exists "rooms delete" on public.rooms;
create policy "rooms select" on public.rooms for select
  using (is_public or owner_id = auth.uid() or public.is_room_member(id));
create policy "rooms insert" on public.rooms for insert
  with check (owner_id = auth.uid() and (not is_public or public.is_admin()));
create policy "rooms update" on public.rooms for update
  using (owner_id = auth.uid() or (is_public and public.is_admin()))
  with check ((owner_id = auth.uid() and not is_public) or public.is_admin());
create policy "rooms delete" on public.rooms for delete
  using (owner_id = auth.uid() or public.is_admin());

-- member list of a public room is visible to anyone in it (same as before); keep policy
create or replace function public.join_room(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_code text; v_public boolean;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id, code, is_public into v_id, v_code, v_public from rooms where code = upper(trim(p_code));
  if v_id is null then raise exception 'Room not found'; end if;
  if not v_public and not exists (select 1 from room_members where room_id = v_id and user_id = auth.uid())
     and (select count(*) from room_members where room_id = v_id) >= 30 then
    raise exception 'Room is full';
  end if;
  insert into room_members (room_id, user_id) values (v_id, auth.uid()) on conflict do nothing;
  return v_code;
end $$;

-- public rooms never use the host-driven advance
create or replace function public.room_advance(p_room uuid, p_expected_end timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare r rooms%rowtype; v_next text; v_cycle int; v_ms int;
begin
  if not public.is_room_member(p_room) then raise exception 'not a member'; end if;
  select * into r from rooms where id = p_room for update;
  if r.is_public or r.status <> 'running' or r.ends_at is null or r.ends_at <> p_expected_end or r.ends_at > now() + interval '2 seconds' then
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
  update rooms set mode = v_next, cycle = v_cycle, remaining_ms = v_ms, status = 'running',
    ends_at = greatest(r.ends_at, now() - interval '1 minute') + make_interval(secs => v_ms / 1000.0),
    updated_at = now()
  where id = p_room;
end $$;

-- ============ room chat ============
create table if not exists public.room_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 1000),
  -- author snapshot (other users' profiles aren't readable under RLS)
  author_name text not null default '',
  author_username text not null default '',
  author_avatar text,
  author_xp int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists room_messages_room_idx on public.room_messages (room_id, created_at desc);
alter table public.room_messages enable row level security;
drop policy if exists "room msgs read" on public.room_messages;
drop policy if exists "room msgs send" on public.room_messages;
drop policy if exists "room msgs delete" on public.room_messages;
create policy "room msgs read" on public.room_messages for select using (public.is_room_member(room_id) or public.is_admin());
create policy "room msgs send" on public.room_messages for insert with check (user_id = auth.uid() and public.is_room_member(room_id));
create policy "room msgs delete" on public.room_messages for delete using (user_id = auth.uid() or public.is_admin());

create or replace function public.room_messages_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare p profiles%rowtype;
begin
  if (select count(*) from room_messages where user_id = new.user_id and created_at > now() - interval '10 seconds') >= 10 then
    raise exception 'You are sending messages too fast';
  end if;
  select * into p from profiles where id = new.user_id;
  new.author_name := coalesce(nullif(p.name, ''), p.username);
  new.author_username := p.username;
  new.author_avatar := p.avatar_url;
  new.author_xp := p.xp;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists room_messages_before_insert on public.room_messages;
create trigger room_messages_before_insert before insert on public.room_messages
  for each row execute function public.room_messages_before_insert();

do $$ begin
  alter publication supabase_realtime add table public.room_messages;
exception when duplicate_object then null; end $$;
alter table public.room_messages replica identity full;

-- ============ public room listing ============
create or replace function public.public_rooms()
returns table (id uuid, code text, name text, description text, emoji text, focus_min int, short_min int, long_min int,
               long_every int, anchor_at timestamptz, members bigint, joined boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.code, r.name, r.description, r.emoji, r.focus_min, r.short_min, r.long_min, r.long_every, r.anchor_at,
         (select count(*) from room_members m where m.room_id = r.id),
         exists (select 1 from room_members m where m.room_id = r.id and m.user_id = auth.uid())
  from rooms r where r.is_public
  order by r.created_at;
$$;
revoke execute on function public.public_rooms() from anon;
grant execute on function public.public_rooms() to authenticated;

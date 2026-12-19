-- 0009: @mentions in room chat + a notifications inbox.

create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('mention')),
  actor_id uuid references auth.users(id) on delete cascade,
  actor_name text not null default '',
  actor_username text not null default '',
  room_id uuid references public.rooms(id) on delete cascade,
  room_code text,
  room_name text,
  body text not null default '',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "own notifications" on public.notifications;
drop policy if exists "delete own notifications" on public.notifications;
create policy "own notifications" on public.notifications for select using (user_id = auth.uid());
create policy "delete own notifications" on public.notifications for delete using (user_id = auth.uid());

create or replace function public.mark_notifications_read()
returns void language sql security definer set search_path = public as $$
  update notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;
grant execute on function public.mark_notifications_read() to authenticated;

-- People you can @mention in a room: its members, plus your friends (tagging a friend invites them).
create or replace function public.room_mentionables(p_room uuid)
returns table (user_id uuid, name text, username text, avatar_url text, xp int, in_room boolean, is_friend boolean)
language sql stable security definer set search_path = public as $$
  with ppl as (
    select m.user_id as id from room_members m where m.room_id = p_room
    union
    select f.friend_id from friendships f where f.user_id = auth.uid()
  )
  select p.id, coalesce(nullif(p.name, ''), p.username), p.username, p.avatar_url, p.xp,
         exists (select 1 from room_members m where m.room_id = p_room and m.user_id = p.id),
         are_friends(auth.uid(), p.id)
  from ppl join profiles p on p.id = ppl.id
  where public.is_room_member(p_room) and p.id <> auth.uid()
  order by 6 desc, 2;
$$;
revoke execute on function public.room_mentionables(uuid) from anon;
grant execute on function public.room_mentionables(uuid) to authenticated;

-- After a room message is saved, notify everyone it @mentions (room members, or the sender's friends).
create or replace function public.notify_room_mentions()
returns trigger language plpgsql security definer set search_path = public as $$
declare r rooms%rowtype;
begin
  if position('@' in new.body) = 0 then return new; end if;
  select * into r from rooms where id = new.room_id;
  insert into notifications (user_id, kind, actor_id, actor_name, actor_username, room_id, room_code, room_name, body)
  select p.id, 'mention', new.user_id, new.author_name, new.author_username, r.id, r.code, r.name, left(new.body, 200)
  from (
    select distinct lower(m[1]) as uname
    from regexp_matches(new.body, '@([A-Za-z0-9_]{3,20})', 'g') as m
    limit 10
  ) t
  join profiles p on p.username = t.uname
  where p.id <> new.user_id
    and (exists (select 1 from room_members rm where rm.room_id = r.id and rm.user_id = p.id)
         or exists (select 1 from friendships f where f.user_id = new.user_id and f.friend_id = p.id));
  return new;
end $$;
drop trigger if exists notify_room_mentions on public.room_messages;
create trigger notify_room_mentions after insert on public.room_messages
  for each row execute function public.notify_room_mentions();

do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null; end $$;

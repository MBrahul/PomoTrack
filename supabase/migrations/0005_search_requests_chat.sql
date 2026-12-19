-- 0005: user search, friend requests, friend-visible profiles, 1:1 chat between friends.

-- ============ discoverability ============
alter table public.profiles add column if not exists discoverable boolean not null default true;

create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where user_id = a and friend_id = b);
$$;

-- ============ friend requests ============
create table if not exists public.friend_requests (
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create index if not exists friend_requests_to_idx on public.friend_requests (to_id);
alter table public.friend_requests enable row level security;
drop policy if exists "own requests" on public.friend_requests;
create policy "own requests" on public.friend_requests for select using (from_id = auth.uid() or to_id = auth.uid());

create or replace function public.relation_to(p_other uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then 'anon'
    when p_other = auth.uid() then 'me'
    when exists (select 1 from friendships where user_id = auth.uid() and friend_id = p_other) then 'friend'
    when exists (select 1 from friend_requests where from_id = auth.uid() and to_id = p_other) then 'outgoing'
    when exists (select 1 from friend_requests where from_id = p_other and to_id = auth.uid()) then 'incoming'
    else 'none' end;
$$;

create or replace function public.make_friends(a uuid, b uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into friendships (user_id, friend_id) values (a, b), (b, a) on conflict do nothing;
  delete from friend_requests where (from_id = a and to_id = b) or (from_id = b and to_id = a);
  perform grant_achievement(a, 'social');
  perform grant_achievement(b, 'social');
end $$;
revoke execute on function public.make_friends(uuid, uuid) from public, anon, authenticated;

-- invite codes still add instantly (having the code is consent); clear any pending request too
create or replace function public.add_friend(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare v_friend uuid; v_name text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id, coalesce(nullif(name, ''), username) into v_friend, v_name from profiles where invite_code = upper(trim(p_code));
  if v_friend is null then raise exception 'No one has that invite code'; end if;
  if v_friend = auth.uid() then raise exception 'That is your own code'; end if;
  perform make_friends(auth.uid(), v_friend);
  return v_name;
end $$;

-- returns 'sent' or 'accepted' (if they had already asked you)
create or replace function public.send_friend_request(p_to uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_rel text := relation_to(p_to);
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from profiles where id = p_to) then raise exception 'User not found'; end if;
  if v_rel = 'me' then raise exception 'That is you'; end if;
  if v_rel = 'friend' then raise exception 'You are already friends'; end if;
  if v_rel = 'incoming' then perform make_friends(auth.uid(), p_to); return 'accepted'; end if;
  if (select count(*) from friend_requests where from_id = auth.uid() and created_at > now() - interval '1 day') >= 50 then
    raise exception 'Too many requests today, try again tomorrow';
  end if;
  insert into friend_requests (from_id, to_id) values (auth.uid(), p_to) on conflict do nothing;
  return 'sent';
end $$;

create or replace function public.respond_friend_request(p_from uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from friend_requests where from_id = p_from and to_id = auth.uid()) then
    raise exception 'No such request';
  end if;
  if p_accept then perform make_friends(auth.uid(), p_from);
  else delete from friend_requests where from_id = p_from and to_id = auth.uid(); end if;
end $$;

create or replace function public.cancel_friend_request(p_to uuid)
returns void language sql security definer set search_path = public as $$
  delete from friend_requests where from_id = auth.uid() and to_id = p_to;
$$;

create or replace function public.my_friend_requests()
returns table (user_id uuid, name text, username text, avatar_url text, xp int, direction text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(nullif(p.name, ''), p.username), p.username, p.avatar_url, p.xp,
         case when r.to_id = auth.uid() then 'incoming' else 'outgoing' end, r.created_at
  from friend_requests r
  join profiles p on p.id = case when r.to_id = auth.uid() then r.from_id else r.to_id end
  where r.to_id = auth.uid() or r.from_id = auth.uid()
  order by r.created_at desc;
$$;

-- ============ search ============
-- Exact @username / invite code always match; partial name/username only for discoverable users.
create or replace function public.search_users(p_query text)
returns table (user_id uuid, name text, username text, avatar_url text, xp int, relation text)
language sql stable security definer set search_path = public as $$
  with q as (select lower(trim(both '@ ' from coalesce(p_query, ''))) as s)
  select p.id, coalesce(nullif(p.name, ''), p.username), p.username, p.avatar_url, p.xp, relation_to(p.id)
  from profiles p, q
  where auth.uid() is not null and length(q.s) >= 2 and p.id <> auth.uid()
    and (p.username = q.s or p.invite_code = upper(q.s)
         or (p.discoverable and (p.username like replace(replace(q.s, '%', ''), '_', '\_') || '%'
                                 or p.name ilike '%' || replace(replace(q.s, '%', ''), '_', '\_') || '%')))
  order by (p.username = q.s) desc, p.xp desc
  limit 20;
$$;

-- ============ public_profile: friends can see private profiles; expose relation ============
create or replace function public.public_profile(p_username text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'user_id', case when auth.uid() is not null then p.id end,
    'name', coalesce(nullif(p.name, ''), p.username),
    'username', p.username,
    'avatar_url', p.avatar_url,
    'xp', p.xp,
    'joined', p.created_at,
    'is_me', p.id = auth.uid(),
    'is_public', p.public_profile,
    'relation', relation_to(p.id),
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
  where p.username = lower(p_username)
    and (p.public_profile or p.id = auth.uid() or are_friends(auth.uid(), p.id));
$$;

-- Signed-in users get a minimal card for private, non-friend profiles so they can send a request.
create or replace function public.profile_card(p_username text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('user_id', p.id, 'name', coalesce(nullif(p.name, ''), p.username), 'username', p.username,
                            'avatar_url', p.avatar_url, 'xp', p.xp, 'relation', relation_to(p.id))
  from profiles p
  where auth.uid() is not null and p.username = lower(p_username)
    and (p.discoverable or relation_to(p.id) in ('friend', 'incoming', 'outgoing'));
$$;

-- ============ chat ============
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);
create index if not exists messages_pair_idx on public.messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), created_at desc);
create index if not exists messages_unread_idx on public.messages (recipient_id) where read_at is null;
alter table public.messages enable row level security;
drop policy if exists "read own messages" on public.messages;
create policy "read own messages" on public.messages for select using (sender_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists "send to friends" on public.messages;
create policy "send to friends" on public.messages for insert
  with check (sender_id = auth.uid() and read_at is null and public.are_friends(auth.uid(), recipient_id));

-- simple flood protection: 20 messages / 10 seconds
create or replace function public.messages_rate_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from messages where sender_id = new.sender_id and created_at > now() - interval '10 seconds') >= 20 then
    raise exception 'You are sending messages too fast';
  end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists messages_rate_limit on public.messages;
create trigger messages_rate_limit before insert on public.messages for each row execute function public.messages_rate_limit();

create or replace function public.mark_read(p_from uuid)
returns void language sql security definer set search_path = public as $$
  update messages set read_at = now() where recipient_id = auth.uid() and sender_id = p_from and read_at is null;
$$;

create or replace function public.my_conversations()
returns table (user_id uuid, name text, username text, avatar_url text, xp int, last_body text, last_at timestamptz,
               last_from_me boolean, unread bigint)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(nullif(p.name, ''), p.username), p.username, p.avatar_url, p.xp,
         m.body, m.created_at, m.sender_id = auth.uid(),
         (select count(*) from messages u where u.recipient_id = auth.uid() and u.sender_id = p.id and u.read_at is null)
  from friendships f
  join profiles p on p.id = f.friend_id
  left join lateral (
    select body, created_at, sender_id from messages
    where (sender_id = auth.uid() and recipient_id = p.id) or (sender_id = p.id and recipient_id = auth.uid())
    order by created_at desc limit 1
  ) m on true
  where f.user_id = auth.uid()
  order by m.created_at desc nulls last, 2;
$$;

-- realtime (RLS applies to postgres_changes)
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.friend_requests;
exception when duplicate_object then null; end $$;
alter table public.messages replica identity full;
alter table public.friend_requests replica identity full;

grant execute on function public.search_users(text), public.send_friend_request(uuid), public.respond_friend_request(uuid, boolean),
  public.cancel_friend_request(uuid), public.my_friend_requests(), public.profile_card(text), public.mark_read(uuid),
  public.my_conversations() to authenticated;
revoke execute on function public.search_users(text), public.send_friend_request(uuid), public.respond_friend_request(uuid, boolean),
  public.cancel_friend_request(uuid), public.my_friend_requests(), public.profile_card(text), public.mark_read(uuid),
  public.my_conversations() from anon;

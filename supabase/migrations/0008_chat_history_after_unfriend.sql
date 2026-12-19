-- 0008: keep conversations visible after unfriending (read-only; sending still requires friendship).
drop function if exists public.my_conversations();
create or replace function public.my_conversations()
returns table (user_id uuid, name text, username text, avatar_url text, xp int, last_body text, last_at timestamptz,
               last_from_me boolean, unread bigint, is_friend boolean, relation text)
language sql stable security definer set search_path = public as $$
  with people as (
    select friend_id as id from friendships where user_id = auth.uid()
    union
    select case when sender_id = auth.uid() then recipient_id else sender_id end
    from messages where sender_id = auth.uid() or recipient_id = auth.uid()
  )
  select p.id, coalesce(nullif(p.name, ''), p.username), p.username, p.avatar_url, p.xp,
         m.body, m.created_at, m.sender_id = auth.uid(),
         (select count(*) from messages u where u.recipient_id = auth.uid() and u.sender_id = p.id and u.read_at is null),
         are_friends(auth.uid(), p.id), relation_to(p.id)
  from people x
  join profiles p on p.id = x.id
  left join lateral (
    select body, created_at, sender_id from messages
    where (sender_id = auth.uid() and recipient_id = p.id) or (sender_id = p.id and recipient_id = auth.uid())
    order by created_at desc limit 1
  ) m on true
  order by m.created_at desc nulls last, 2;
$$;
revoke execute on function public.my_conversations() from anon;
grant execute on function public.my_conversations() to authenticated;
